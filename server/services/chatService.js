const prisma = require('../prismaClient');
const { emitToUser, isUserOnline } = require('../socket/socketServer');

const ALLOWED_MSG_REACTIONS = ['LIKE', 'HEART', 'HAHA', 'SAD'];

const PUBLIC_USER_SELECT = {
  id: true,
  studentId: true,
  fullName: true,
  major: true,
  avatarUrl: true,
};

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function parseMarketContext(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function formatMessage(msg, currentUserId) {
  const reactionCounts = { LIKE: 0, HEART: 0, HAHA: 0, SAD: 0 };
  let myReaction = null;

  for (const r of msg.reactions || []) {
    if (Object.hasOwn(reactionCounts, r.type)) {
      reactionCounts[r.type] += 1;
    }
    if (r.userId === currentUserId) {
      myReaction = r.type;
    }
  }

  return {
    id: msg.id,
    senderId: msg.senderId,
    receiverId: msg.receiverId,
    content: msg.content,
    imageUrl: msg.imageUrl,
    marketContext: parseMarketContext(msg.marketContext),
    isRead: msg.isRead,
    createdAt: msg.createdAt,
    reactionCounts,
    myReaction,
  };
}

async function listConversations(currentUserId) {
  const uid = Number(currentUserId);

  const [users, messages] = await Promise.all([
    prisma.user.findMany({
      where: { id: { not: uid } },
      select: PUBLIC_USER_SELECT,
      orderBy: { fullName: 'asc' },
    }),
    prisma.directMessage.findMany({
      where: {
        OR: [{ senderId: uid }, { receiverId: uid }],
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const lastMessageMap = new Map();
  const unreadCountMap = new Map();

  for (const msg of messages) {
    const partnerId = msg.senderId === uid ? msg.receiverId : msg.senderId;
    if (!lastMessageMap.has(partnerId)) {
      lastMessageMap.set(partnerId, {
        id: msg.id,
        content: msg.content || (msg.imageUrl ? '[Hình ảnh]' : '[Giao dịch chợ]'),
        senderId: msg.senderId,
        createdAt: msg.createdAt,
      });
    }
    if (msg.receiverId === uid && !msg.isRead) {
      unreadCountMap.set(partnerId, (unreadCountMap.get(partnerId) || 0) + 1);
    }
  }

  return users
    .map((u) => ({
      ...u,
      isOnline: isUserOnline(u.id),
      lastMessage: lastMessageMap.get(u.id) || null,
      unreadCount: unreadCountMap.get(u.id) || 0,
    }))
    .sort((a, b) => {
      if (a.lastMessage && b.lastMessage) {
        return new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt);
      }
      if (a.lastMessage) return -1;
      if (b.lastMessage) return 1;
      if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
      return a.fullName.localeCompare(b.fullName, 'vi');
    });
}

async function getMessagesWithPartner(currentUserId, partnerIdInput) {
  const uid = Number(currentUserId);
  const partnerId = Number(partnerIdInput);

  if (!Number.isInteger(partnerId) || partnerId <= 0) {
    throw createHttpError(400, 'Mã người nhận không hợp lệ.');
  }

  const partner = await prisma.user.findUnique({
    where: { id: partnerId },
    select: PUBLIC_USER_SELECT,
  });
  if (!partner) {
    throw createHttpError(404, 'Không tìm thấy người dùng.');
  }

  const readResult = await prisma.directMessage.updateMany({
    where: {
      senderId: partnerId,
      receiverId: uid,
      isRead: false,
    },
    data: { isRead: true },
  });

  if (readResult.count > 0) {
    emitToUser(partnerId, 'chat:messages_read', { readerId: uid });
  }

  const messages = await prisma.directMessage.findMany({
    where: {
      OR: [
        { senderId: uid, receiverId: partnerId },
        { senderId: partnerId, receiverId: uid },
      ],
    },
    include: {
      reactions: {
        select: { userId: true, type: true },
      },
    },
    orderBy: { createdAt: 'asc' },
    take: 100,
  });

  return {
    partner: {
      ...partner,
      isOnline: isUserOnline(partner.id),
    },
    messages: messages.map((m) => formatMessage(m, uid)),
  };
}

async function sendDirectMessage(
  currentUserId,
  { receiverId, content, imageUrl, marketContext }
) {
  const uid = Number(currentUserId);
  const targetId = Number(receiverId);
  const text = typeof content === 'string' ? content.trim() : '';

  if (!Number.isInteger(targetId) || targetId <= 0) {
    throw createHttpError(400, 'Mã người nhận không hợp lệ.');
  }
  if (uid === targetId) {
    throw createHttpError(400, 'Không thể tự nhắn tin cho chính mình.');
  }

  let serializedContext = null;
  if (marketContext) {
    const parsed = parseMarketContext(marketContext);
    if (parsed && parsed.itemTitle) {
      serializedContext = JSON.stringify({
        itemTitle: String(parsed.itemTitle).trim(),
        priceText: parsed.priceText ? String(parsed.priceText).trim() : '',
        note: parsed.note ? String(parsed.note).trim() : '',
      });
    }
  }

  if (!text && !imageUrl && !serializedContext) {
    throw createHttpError(400, 'Vui lòng nhập nội dung tin nhắn, hình ảnh hoặc ngữ cảnh giao dịch.');
  }

  const [sender, receiver] = await Promise.all([
    prisma.user.findUnique({ where: { id: uid }, select: { fullName: true } }),
    prisma.user.findUnique({ where: { id: targetId }, select: { id: true } }),
  ]);

  if (!receiver) {
    throw createHttpError(404, 'Không tìm thấy người nhận.');
  }

  const created = await prisma.directMessage.create({
    data: {
      senderId: uid,
      receiverId: targetId,
      content: text,
      imageUrl: imageUrl || null,
      marketContext: serializedContext,
    },
    include: {
      reactions: { select: { userId: true, type: true } },
    },
  });

  const previewText =
    text || (serializedContext ? 'Đã gắn thẻ giao dịch chợ sinh viên' : 'Đã gửi một hình ảnh');

  const notification = await prisma.notification.create({
    data: {
      userId: targetId,
      title: `Tin nhắn mới từ ${sender?.fullName || 'Sinh viên QNU'}`,
      body: previewText.slice(0, 120),
      type: 'CHAT',
      linkTab: 'chat',
    },
  });

  const msgForSender = formatMessage(created, uid);
  const msgForReceiver = formatMessage(created, targetId);

  emitToUser(targetId, 'chat:new_message', { message: msgForReceiver });
  emitToUser(targetId, 'notification:new', { notification });

  return msgForSender;
}

async function toggleMessageReaction(currentUserId, messageIdInput, typeInput) {
  const uid = Number(currentUserId);
  const messageId = Number(messageIdInput);
  const type = typeof typeInput === 'string' ? typeInput.trim().toUpperCase() : '';

  if (!Number.isInteger(messageId) || messageId <= 0) {
    throw createHttpError(400, 'Mã tin nhắn không hợp lệ.');
  }
  if (!ALLOWED_MSG_REACTIONS.includes(type)) {
    throw createHttpError(400, 'Loại cảm xúc phải là LIKE, HEART, HAHA hoặc SAD.');
  }

  const message = await prisma.directMessage.findUnique({
    where: { id: messageId },
  });

  if (!message) {
    throw createHttpError(404, 'Không tìm thấy tin nhắn.');
  }
  if (message.senderId !== uid && message.receiverId !== uid) {
    throw createHttpError(403, 'Bạn không có quyền tương tác với tin nhắn này.');
  }

  await prisma.$transaction(async (tx) => {
    const existing = await tx.messageReaction.findUnique({
      where: { messageId_userId: { messageId, userId: uid } },
    });

    if (existing && existing.type === type) {
      await tx.messageReaction.delete({ where: { id: existing.id } });
    } else if (existing) {
      await tx.messageReaction.update({
        where: { id: existing.id },
        data: { type },
      });
    } else {
      await tx.messageReaction.create({
        data: { messageId, userId: uid, type },
      });
    }
  });

  const refreshed = await prisma.directMessage.findUnique({
    where: { id: messageId },
    include: { reactions: { select: { userId: true, type: true } } },
  });

  const otherId = message.senderId === uid ? message.receiverId : message.senderId;
  const senderPayload = formatMessage(refreshed, uid);
  const otherPayload = formatMessage(refreshed, otherId);

  emitToUser(otherId, 'chat:reaction_updated', { message: otherPayload });

  return senderPayload;
}

async function markConversationRead(currentUserId, partnerIdInput) {
  const uid = Number(currentUserId);
  const partnerId = Number(partnerIdInput);

  if (!Number.isInteger(partnerId) || partnerId <= 0) {
    throw createHttpError(400, 'Mã đối tác không hợp lệ.');
  }

  const result = await prisma.directMessage.updateMany({
    where: {
      senderId: partnerId,
      receiverId: uid,
      isRead: false,
    },
    data: { isRead: true },
  });

  if (result.count > 0) {
    emitToUser(partnerId, 'chat:messages_read', { readerId: uid });
  }
}

async function listNotifications(currentUserId) {
  const uid = Number(currentUserId);
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: uid },
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
    prisma.notification.count({
      where: { userId: uid, isRead: false },
    }),
  ]);

  return { notifications, unreadCount };
}

async function markAllNotificationsRead(currentUserId) {
  await prisma.notification.updateMany({
    where: { userId: Number(currentUserId), isRead: false },
    data: { isRead: true },
  });
}

module.exports = {
  listConversations,
  getMessagesWithPartner,
  sendDirectMessage,
  toggleMessageReaction,
  markConversationRead,
  listNotifications,
  markAllNotificationsRead,
};
