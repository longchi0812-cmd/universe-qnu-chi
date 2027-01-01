const prisma = require('../prismaClient');

const PUBLIC_USER_SELECT = {
  id: true,
  studentId: true,
  fullName: true,
  major: true,
  avatarUrl: true,
};

function normalizeVietnamese(str) {
  if (typeof str !== 'string') return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function searchStudents(currentUserId, query) {
  const uid = Number(currentUserId);
  const keyword = normalizeVietnamese(query);

  const [users, relations] = await Promise.all([
    prisma.user.findMany({
      where: { id: { not: uid } },
      select: PUBLIC_USER_SELECT,
      orderBy: { fullName: 'asc' },
    }),
    prisma.friendRequest.findMany({
      where: {
        OR: [{ requesterId: uid }, { receiverId: uid }],
      },
    }),
  ]);

  const relationMap = new Map();
  for (const rel of relations) {
    const otherId = rel.requesterId === uid ? rel.receiverId : rel.requesterId;
    let relationStatus = 'NONE';
    if (rel.status === 'ACCEPTED') {
      relationStatus = 'ACCEPTED';
    } else if (rel.status === 'PENDING') {
      relationStatus = rel.requesterId === uid ? 'PENDING_SENT' : 'PENDING_RECEIVED';
    }
    relationMap.set(otherId, {
      requestId: rel.id,
      relationStatus,
    });
  }

  return users
    .filter((u) => {
      if (!keyword) return true;
      const nameNorm = normalizeVietnamese(u.fullName);
      const studentIdNorm = normalizeVietnamese(u.studentId || '');
      const majorNorm = normalizeVietnamese(u.major || '');
      return (
        nameNorm.includes(keyword) ||
        studentIdNorm.includes(keyword) ||
        majorNorm.includes(keyword)
      );
    })
    .slice(0, 30)
    .map((u) => {
      const rel = relationMap.get(u.id);
      return {
        ...u,
        requestId: rel?.requestId || null,
        relationStatus: rel?.relationStatus || 'NONE',
      };
    });
}

async function getFriendsOverview(currentUserId) {
  const uid = Number(currentUserId);
  const requests = await prisma.friendRequest.findMany({
    where: {
      OR: [{ requesterId: uid }, { receiverId: uid }],
    },
    include: {
      requester: { select: PUBLIC_USER_SELECT },
      receiver: { select: PUBLIC_USER_SELECT },
    },
    orderBy: { updatedAt: 'desc' },
  });

  const friends = [];
  const incomingRequests = [];
  const outgoingRequests = [];

  for (const req of requests) {
    if (req.status === 'ACCEPTED') {
      const friendUser = req.requesterId === uid ? req.receiver : req.requester;
      friends.push({
        requestId: req.id,
        ...friendUser,
      });
    } else if (req.status === 'PENDING') {
      if (req.receiverId === uid) {
        incomingRequests.push({
          requestId: req.id,
          createdAt: req.createdAt,
          user: req.requester,
        });
      } else {
        outgoingRequests.push({
          requestId: req.id,
          createdAt: req.createdAt,
          user: req.receiver,
        });
      }
    }
  }

  return {
    friends,
    incomingRequests,
    outgoingRequests,
  };
}

async function sendFriendRequest(currentUserId, targetUserIdInput) {
  const uid = Number(currentUserId);
  const targetId = Number(targetUserIdInput);

  if (!Number.isInteger(targetId) || targetId <= 0) {
    throw createHttpError(400, 'Mã sinh viên mục tiêu không hợp lệ.');
  }
  if (uid === targetId) {
    throw createHttpError(400, 'Bạn không thể gửi lời mời kết bạn cho chính mình.');
  }

  return prisma.$transaction(async (tx) => {
    const targetUser = await tx.user.findUnique({
      where: { id: targetId },
      select: { id: true, fullName: true },
    });
    if (!targetUser) {
      throw createHttpError(404, 'Không tìm thấy sinh viên cần kết bạn.');
    }

    const existing = await tx.friendRequest.findFirst({
      where: {
        OR: [
          { requesterId: uid, receiverId: targetId },
          { requesterId: targetId, receiverId: uid },
        ],
      },
    });

    if (existing) {
      if (existing.status === 'ACCEPTED') {
        throw createHttpError(409, 'Hai bạn đã là bạn bè.');
      }
      if (existing.requesterId === uid && existing.status === 'PENDING') {
        throw createHttpError(409, 'Bạn đã gửi lời mời kết bạn rồi.');
      }
      if (existing.requesterId === targetId && existing.status === 'PENDING') {
        const accepted = await tx.friendRequest.update({
          where: { id: existing.id },
          data: { status: 'ACCEPTED' },
        });
        return { autoAccepted: true, request: accepted };
      }
    }

    const created = await tx.friendRequest.create({
      data: {
        requesterId: uid,
        receiverId: targetId,
        status: 'PENDING',
      },
    });
    return { autoAccepted: false, request: created };
  });
}

async function respondToFriendRequest(currentUserId, requestIdInput, actionInput) {
  const uid = Number(currentUserId);
  const requestId = Number(requestIdInput);
  const action = typeof actionInput === 'string' ? actionInput.trim().toUpperCase() : '';

  if (!Number.isInteger(requestId) || requestId <= 0) {
    throw createHttpError(400, 'Mã lời mời kết bạn không hợp lệ.');
  }
  if (action !== 'ACCEPT' && action !== 'REJECT') {
    throw createHttpError(400, 'Hành động phải là ACCEPT hoặc REJECT.');
  }

  return prisma.$transaction(async (tx) => {
    const request = await tx.friendRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw createHttpError(404, 'Không tìm thấy lời mời kết bạn.');
    }
    if (request.receiverId !== uid) {
      throw createHttpError(403, 'Bạn không có quyền phản hồi lời mời này.');
    }
    if (request.status !== 'PENDING') {
      throw createHttpError(400, 'Lời mời kết bạn này đã được xử lý.');
    }

    if (action === 'ACCEPT') {
      await tx.friendRequest.update({
        where: { id: requestId },
        data: { status: 'ACCEPTED' },
      });
      return 'Đã chấp nhận lời mời kết bạn.';
    }

    await tx.friendRequest.delete({ where: { id: requestId } });
    return 'Đã từ chối lời mời kết bạn.';
  });
}

async function removeFriendOrCancel(currentUserId, otherUserIdInput) {
  const uid = Number(currentUserId);
  const otherId = Number(otherUserIdInput);

  if (!Number.isInteger(otherId) || otherId <= 0) {
    throw createHttpError(400, 'Mã người dùng không hợp lệ.');
  }

  const deleted = await prisma.friendRequest.deleteMany({
    where: {
      OR: [
        { requesterId: uid, receiverId: otherId },
        { requesterId: otherId, receiverId: uid },
      ],
    },
  });

  if (deleted.count === 0) {
    throw createHttpError(404, 'Không tìm thấy quan hệ bạn bè hoặc lời mời.');
  }
}

module.exports = {
  searchStudents,
  getFriendsOverview,
  sendFriendRequest,
  respondToFriendRequest,
  removeFriendOrCancel,
};
