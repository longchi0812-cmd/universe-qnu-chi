const prisma = require('../prismaClient');

const ALLOWED_CATEGORIES = ['Đồ điện tử', 'Sách & Giáo trình', 'Đồ gia dụng', 'Phụ kiện', 'Khác'];
const ALLOWED_CONDITIONS = ['Mới 99%', 'Còn tốt', 'Đã qua sử dụng'];

const PUBLIC_USER_SELECT = {
  id: true,
  fullName: true,
  studentId: true,
};

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function listSecondhandOverview(currentUserId, { type, search } = {}) {
  const uid = Number(currentUserId);
  const typeFilter = typeof type === 'string' ? type.trim().toUpperCase() : 'ALL';
  const keyword = typeof search === 'string' ? search.trim().toLowerCase() : '';

  const [user, items, proposals] = await Promise.all([
    prisma.user.findUnique({
      where: { id: uid },
      select: { ucBalance: true },
    }),
    prisma.secondhandItem.findMany({
      include: {
        seller: { select: PUBLIC_USER_SELECT },
        buyer: { select: PUBLIC_USER_SELECT },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.tradeProposal.findMany({
      where: {
        OR: [{ proposerId: uid }, { item: { sellerId: uid } }],
      },
      include: {
        proposer: { select: PUBLIC_USER_SELECT },
        item: {
          select: {
            id: true,
            sellerId: true,
            title: true,
            type: true,
            status: true,
            seller: { select: PUBLIC_USER_SELECT },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const filteredItems = items.filter((item) => {
    const matchType = !typeFilter || typeFilter === 'ALL' || item.type === typeFilter;
    const matchSearch =
      !keyword ||
      item.title.toLowerCase().includes(keyword) ||
      item.category.toLowerCase().includes(keyword) ||
      (item.description && item.description.toLowerCase().includes(keyword)) ||
      (item.desiredItem && item.desiredItem.toLowerCase().includes(keyword));
    return matchType && matchSearch;
  });

  const incomingProposals = proposals.filter((p) => p.item.sellerId === uid);
  const outgoingProposals = proposals.filter((p) => p.proposerId === uid);

  return {
    ucBalance: user?.ucBalance ?? 0,
    categories: ALLOWED_CATEGORIES,
    conditions: ALLOWED_CONDITIONS,
    items: filteredItems,
    incomingProposals,
    outgoingProposals,
  };
}

async function createSecondhandItem(userId, payload) {
  const uid = Number(userId);
  const type =
    typeof payload.type === 'string' && payload.type.trim().toUpperCase() === 'BARTER'
      ? 'BARTER'
      : 'SELL';
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const category = typeof payload.category === 'string' ? payload.category.trim() : 'Khác';
  const condition =
    typeof payload.condition === 'string' && ALLOWED_CONDITIONS.includes(payload.condition.trim())
      ? payload.condition.trim()
      : 'Còn tốt';
  const description = typeof payload.description === 'string' ? payload.description.trim() : '';
  const desiredItem = typeof payload.desiredItem === 'string' ? payload.desiredItem.trim() : '';
  const priceUc =
    payload.priceUc !== undefined && payload.priceUc !== null && payload.priceUc !== ''
      ? Number(payload.priceUc)
      : 0;

  if (!title) {
    throw createHttpError(400, 'Vui lòng nhập tên vật phẩm.');
  }
  if (!ALLOWED_CATEGORIES.includes(category)) {
    throw createHttpError(400, 'Danh mục vật phẩm không hợp lệ.');
  }
  if (type === 'SELL' && (!Number.isInteger(priceUc) || priceUc <= 0)) {
    throw createHttpError(400, 'Vật phẩm đăng bán (SELL) phải có giá lớn hơn 0 UC.');
  }
  if (type === 'BARTER' && !desiredItem) {
    throw createHttpError(400, 'Vật phẩm trao đổi (BARTER) cần ghi rõ món đồ muốn đổi.');
  }

  return prisma.secondhandItem.create({
    data: {
      sellerId: uid,
      type,
      title,
      category,
      condition,
      description: description || null,
      priceUc: type === 'SELL' ? priceUc : 0,
      desiredItem: type === 'BARTER' ? desiredItem : null,
      imageUrl: payload.imageUrl || null,
      status: 'AVAILABLE',
    },
    include: {
      seller: { select: PUBLIC_USER_SELECT },
    },
  });
}

async function buySecondhandItem(buyerIdInput, itemIdInput) {
  const buyerId = Number(buyerIdInput);
  const itemId = Number(itemIdInput);

  if (!Number.isInteger(itemId) || itemId <= 0) {
    throw createHttpError(400, 'Mã vật phẩm không hợp lệ.');
  }

  return prisma.$transaction(async (tx) => {
    const item = await tx.secondhandItem.findUnique({ where: { id: itemId } });
    if (!item) {
      throw createHttpError(404, 'Không tìm thấy vật phẩm.');
    }
    if (item.sellerId === buyerId) {
      throw createHttpError(400, 'Bạn không thể tự mua vật phẩm của chính mình.');
    }
    if (item.status !== 'AVAILABLE') {
      throw createHttpError(409, 'Vật phẩm này đã được bán hoặc trao đổi.');
    }
    if (item.type !== 'SELL' || item.priceUc <= 0) {
      throw createHttpError(400, 'Vật phẩm này chỉ hỗ trợ trao đổi, không bán trực tiếp.');
    }

    const debit = await tx.user.updateMany({
      where: {
        id: buyerId,
        ucBalance: { gte: item.priceUc },
      },
      data: {
        ucBalance: { decrement: item.priceUc },
      },
    });

    if (debit.count === 0) {
      throw createHttpError(
        400,
        `Số dư ví UC không đủ (cần ${item.priceUc} UC để mua vật phẩm này).`
      );
    }

    const markSold = await tx.secondhandItem.updateMany({
      where: { id: itemId, status: 'AVAILABLE' },
      data: { status: 'SOLD', buyerId },
    });

    if (markSold.count === 0) {
      throw createHttpError(409, 'Vật phẩm vừa có người khác mua.');
    }

    const [buyerUser, sellerUser] = await Promise.all([
      tx.user.findUnique({ where: { id: buyerId }, select: { ucBalance: true } }),
      tx.user.update({
        where: { id: item.sellerId },
        data: { ucBalance: { increment: item.priceUc } },
        select: { ucBalance: true },
      }),
    ]);

    await tx.ucLedger.createMany({
      data: [
        {
          userId: buyerId,
          amountUc: -item.priceUc,
          balanceAfter: buyerUser.ucBalance,
          type: 'SECONDHAND_BUY',
          description: `Mua đồ cũ: ${item.title}`,
          referenceId: item.id,
        },
        {
          userId: item.sellerId,
          amountUc: item.priceUc,
          balanceAfter: sellerUser.ucBalance,
          type: 'SECONDHAND_SELL',
          description: `Bán đồ cũ thành công: ${item.title}`,
          referenceId: item.id,
        },
      ],
    });

    await tx.tradeProposal.updateMany({
      where: { itemId, status: 'PENDING' },
      data: { status: 'REJECTED' },
    });

    return item;
  });
}

async function createTradeProposal(userId, itemIdInput, payload) {
  const proposerId = Number(userId);
  const itemId = Number(itemIdInput);
  const offeredItemTitle =
    typeof payload.offeredItemTitle === 'string' ? payload.offeredItemTitle.trim() : '';
  const offeredNote =
    typeof payload.offeredNote === 'string' ? payload.offeredNote.trim() : '';
  const cashTopUpUc =
    payload.cashTopUpUc !== undefined &&
    payload.cashTopUpUc !== null &&
    payload.cashTopUpUc !== ''
      ? Number(payload.cashTopUpUc)
      : 0;

  if (!Number.isInteger(itemId) || itemId <= 0) {
    throw createHttpError(400, 'Mã vật phẩm không hợp lệ.');
  }
  if (!offeredItemTitle) {
    throw createHttpError(400, 'Vui lòng nhập tên vật phẩm bạn muốn đem ra trao đổi.');
  }
  if (!Number.isInteger(cashTopUpUc) || cashTopUpUc < 0) {
    throw createHttpError(400, 'Số xu UC bù thêm phải là số nguyên không âm.');
  }

  const item = await prisma.secondhandItem.findUnique({ where: { id: itemId } });
  if (!item) {
    throw createHttpError(404, 'Không tìm thấy vật phẩm.');
  }
  if (item.sellerId === proposerId) {
    throw createHttpError(400, 'Bạn không thể gửi đề xuất trao đổi cho vật phẩm của chính mình.');
  }
  if (item.status !== 'AVAILABLE') {
    throw createHttpError(409, 'Vật phẩm này đã hoàn tất giao dịch.');
  }

  return prisma.tradeProposal.create({
    data: {
      itemId,
      proposerId,
      offeredItemTitle,
      offeredNote: offeredNote || null,
      cashTopUpUc,
      status: 'PENDING',
    },
  });
}

async function respondToTradeProposal(userId, proposalIdInput, actionInput) {
  const uid = Number(userId);
  const proposalId = Number(proposalIdInput);
  const action = typeof actionInput === 'string' ? actionInput.trim().toUpperCase() : '';

  if (!Number.isInteger(proposalId) || proposalId <= 0) {
    throw createHttpError(400, 'Mã đề xuất trao đổi không hợp lệ.');
  }
  if (action !== 'ACCEPT' && action !== 'REJECT') {
    throw createHttpError(400, 'Hành động phải là ACCEPT hoặc REJECT.');
  }

  return prisma.$transaction(async (tx) => {
    const proposal = await tx.tradeProposal.findUnique({
      where: { id: proposalId },
      include: { item: true },
    });

    if (!proposal) {
      throw createHttpError(404, 'Không tìm thấy đề xuất trao đổi.');
    }
    if (proposal.item.sellerId !== uid) {
      throw createHttpError(403, 'Chỉ chủ vật phẩm mới có quyền phản hồi đề xuất này.');
    }
    if (proposal.status !== 'PENDING') {
      throw createHttpError(400, 'Đề xuất này đã được xử lý.');
    }

    if (action === 'REJECT') {
      await tx.tradeProposal.update({
        where: { id: proposalId },
        data: { status: 'REJECTED' },
      });
      return 'Đã từ chối đề xuất trao đổi.';
    }

    if (proposal.item.status !== 'AVAILABLE') {
      throw createHttpError(409, 'Vật phẩm này đã được bán hoặc trao đổi.');
    }

    if (proposal.cashTopUpUc > 0) {
      const debit = await tx.user.updateMany({
        where: {
          id: proposal.proposerId,
          ucBalance: { gte: proposal.cashTopUpUc },
        },
        data: {
          ucBalance: { decrement: proposal.cashTopUpUc },
        },
      });

      if (debit.count === 0) {
        throw createHttpError(
          400,
          `Người đề xuất không đủ ${proposal.cashTopUpUc} UC bù thêm để hoàn tất trao đổi.`
        );
      }

      const [proposerUser, sellerUser] = await Promise.all([
        tx.user.findUnique({
          where: { id: proposal.proposerId },
          select: { ucBalance: true },
        }),
        tx.user.update({
          where: { id: uid },
          data: { ucBalance: { increment: proposal.cashTopUpUc } },
          select: { ucBalance: true },
        }),
      ]);

      await tx.ucLedger.createMany({
        data: [
          {
            userId: proposal.proposerId,
            amountUc: -proposal.cashTopUpUc,
            balanceAfter: proposerUser.ucBalance,
            type: 'TRADE_TOPUP_OUT',
            description: `Bù UC trao đổi vật phẩm: ${proposal.item.title}`,
            referenceId: proposal.id,
          },
          {
            userId: uid,
            amountUc: proposal.cashTopUpUc,
            balanceAfter: sellerUser.ucBalance,
            type: 'TRADE_TOPUP_IN',
            description: `Nhận UC bù trao đổi vật phẩm: ${proposal.item.title}`,
            referenceId: proposal.id,
          },
        ],
      });
    }

    await tx.tradeProposal.update({
      where: { id: proposalId },
      data: { status: 'ACCEPTED' },
    });

    await tx.tradeProposal.updateMany({
      where: {
        itemId: proposal.itemId,
        id: { not: proposalId },
        status: 'PENDING',
      },
      data: { status: 'REJECTED' },
    });

    await tx.secondhandItem.update({
      where: { id: proposal.itemId },
      data: {
        status: 'TRADED',
        buyerId: proposal.proposerId,
      },
    });

    return 'Đã chấp nhận đề xuất trao đổi vật phẩm thành công!';
  });
}

module.exports = {
  listSecondhandOverview,
  createSecondhandItem,
  buySecondhandItem,
  createTradeProposal,
  respondToTradeProposal,
};
