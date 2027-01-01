const prisma = require('../prismaClient');

const ALLOWED_CATEGORIES = ['Mua đồ', 'In ấn', 'Lấy hàng', 'Khác'];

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

async function listErrandsOverview(currentUserId, filter = 'ALL') {
  const uid = Number(currentUserId);
  const normalizedFilter = typeof filter === 'string' ? filter.trim().toUpperCase() : 'ALL';

  let whereClause;
  if (normalizedFilter === 'OPEN') {
    whereClause = { status: 'OPEN' };
  } else if (normalizedFilter === 'MY_JOBS') {
    whereClause = {
      OR: [{ requesterId: uid }, { runnerId: uid }],
    };
  }

  const [user, orders] = await Promise.all([
    prisma.user.findUnique({
      where: { id: uid },
      select: { ucBalance: true },
    }),
    prisma.errandOrder.findMany({
      where: whereClause,
      include: {
        requester: { select: PUBLIC_USER_SELECT },
        runner: { select: PUBLIC_USER_SELECT },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  return {
    ucBalance: user?.ucBalance ?? 0,
    categories: ALLOWED_CATEGORIES,
    orders,
  };
}

async function createErrandOrder(userId, payload) {
  const uid = Number(userId);
  const category = typeof payload.category === 'string' ? payload.category.trim() : '';
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const pickupLocation =
    typeof payload.pickupLocation === 'string' ? payload.pickupLocation.trim() : '';
  const dropoffLocation =
    typeof payload.dropoffLocation === 'string' ? payload.dropoffLocation.trim() : '';
  const description =
    typeof payload.description === 'string' ? payload.description.trim() : '';
  const feeUc = Number(payload.feeUc);
  const tipUc =
    payload.tipUc !== undefined && payload.tipUc !== null && payload.tipUc !== ''
      ? Number(payload.tipUc)
      : 0;

  if (!ALLOWED_CATEGORIES.includes(category)) {
    throw createHttpError(400, 'Loại dịch vụ không hợp lệ.');
  }
  if (!title || !pickupLocation || !dropoffLocation) {
    throw createHttpError(
      400,
      'Vui lòng nhập đầy đủ tiêu đề công việc, điểm lấy và điểm giao.'
    );
  }
  if (!Number.isInteger(feeUc) || feeUc < 1) {
    throw createHttpError(400, 'Phí công phải là số nguyên tối thiểu 1 UC.');
  }
  if (!Number.isInteger(tipUc) || tipUc < 0) {
    throw createHttpError(400, 'Tiền tip phải là số nguyên không âm.');
  }

  const totalUc = feeUc + tipUc;

  return prisma.$transaction(async (tx) => {
    const debit = await tx.user.updateMany({
      where: {
        id: uid,
        ucBalance: { gte: totalUc },
      },
      data: {
        ucBalance: { decrement: totalUc },
      },
    });

    if (debit.count === 0) {
      throw createHttpError(
        400,
        `Số dư ví UC không đủ để tạm khóa ${totalUc} UC (phí ${feeUc} + tip ${tipUc}).`
      );
    }

    const updatedUser = await tx.user.findUnique({
      where: { id: uid },
      select: { ucBalance: true },
    });

    const order = await tx.errandOrder.create({
      data: {
        requesterId: uid,
        category,
        title,
        pickupLocation,
        dropoffLocation,
        description: description || null,
        feeUc,
        tipUc,
        totalUc,
        status: 'OPEN',
      },
    });

    await tx.ucLedger.create({
      data: {
        userId: uid,
        amountUc: -totalUc,
        balanceAfter: updatedUser.ucBalance,
        type: 'ERRAND_ESCROW',
        description: `Tạm khóa UC đơn nhờ đi hộ: ${title}`,
        referenceId: order.id,
      },
    });

    return order;
  });
}

async function acceptErrandOrder(userId, orderIdInput) {
  const uid = Number(userId);
  const orderId = Number(orderIdInput);

  if (!Number.isInteger(orderId) || orderId <= 0) {
    throw createHttpError(400, 'Mã đơn không hợp lệ.');
  }

  return prisma.$transaction(async (tx) => {
    const order = await tx.errandOrder.findUnique({ where: { id: orderId } });
    if (!order) {
      throw createHttpError(404, 'Không tìm thấy đơn nhờ đi hộ.');
    }
    if (order.requesterId === uid) {
      throw createHttpError(400, 'Bạn không thể tự nhận đơn do chính mình đăng.');
    }
    if (order.status !== 'OPEN') {
      throw createHttpError(409, 'Đơn này đã có runner nhận hoặc đã kết thúc.');
    }

    const updated = await tx.errandOrder.updateMany({
      where: { id: orderId, status: 'OPEN' },
      data: { runnerId: uid, status: 'IN_PROGRESS' },
    });

    if (updated.count === 0) {
      throw createHttpError(409, 'Đơn này vừa được người khác nhận.');
    }
  });
}

async function requestCancelErrand(userId, orderIdInput, reasonInput) {
  const uid = Number(userId);
  const orderId = Number(orderIdInput);
  const reason = typeof reasonInput === 'string' ? reasonInput.trim() : '';

  if (!Number.isInteger(orderId) || orderId <= 0) {
    throw createHttpError(400, 'Mã đơn không hợp lệ.');
  }
  if (!reason) {
    throw createHttpError(400, 'Vui lòng nhập lý do xin hủy đơn.');
  }

  return prisma.$transaction(async (tx) => {
    const order = await tx.errandOrder.findUnique({ where: { id: orderId } });
    if (!order) {
      throw createHttpError(404, 'Không tìm thấy đơn nhờ đi hộ.');
    }
    if (order.requesterId !== uid && order.runnerId !== uid) {
      throw createHttpError(403, 'Bạn không thuộc đơn hàng này.');
    }

    if (order.status === 'OPEN' && order.requesterId === uid) {
      await tx.errandOrder.update({
        where: { id: orderId },
        data: {
          status: 'CANCELLED',
          cancelRequestedBy: uid,
          cancelReason: reason,
        },
      });

      const refundedUser = await tx.user.update({
        where: { id: order.requesterId },
        data: { ucBalance: { increment: order.totalUc } },
        select: { ucBalance: true },
      });

      await tx.ucLedger.create({
        data: {
          userId: order.requesterId,
          amountUc: order.totalUc,
          balanceAfter: refundedUser.ucBalance,
          type: 'ERRAND_REFUND',
          description: `Hoàn UC hủy đơn chưa có runner: ${order.title}`,
          referenceId: order.id,
        },
      });
      return 'Đã hủy đơn và hoàn lại xu UC tạm khóa.';
    }

    if (order.status !== 'IN_PROGRESS') {
      throw createHttpError(400, 'Không thể gửi yêu cầu hủy ở trạng thái hiện tại.');
    }

    await tx.errandOrder.update({
      where: { id: orderId },
      data: {
        status: 'CANCEL_REQUESTED',
        cancelRequestedBy: uid,
        cancelReason: reason,
      },
    });

    return 'Đã gửi yêu cầu xin hủy kèm lý do. Đang chờ phía còn lại xác nhận.';
  });
}

async function resolveCancelErrand(userId, orderIdInput, approve) {
  const uid = Number(userId);
  const orderId = Number(orderIdInput);

  if (!Number.isInteger(orderId) || orderId <= 0) {
    throw createHttpError(400, 'Mã đơn không hợp lệ.');
  }

  return prisma.$transaction(async (tx) => {
    const order = await tx.errandOrder.findUnique({ where: { id: orderId } });
    if (!order) {
      throw createHttpError(404, 'Không tìm thấy đơn nhờ đi hộ.');
    }
    if (order.requesterId !== uid && order.runnerId !== uid) {
      throw createHttpError(403, 'Bạn không thuộc đơn hàng này.');
    }
    if (order.status !== 'CANCEL_REQUESTED') {
      throw createHttpError(400, 'Đơn này không ở trạng thái chờ duyệt hủy.');
    }
    if (order.cancelRequestedBy === uid) {
      throw createHttpError(403, 'Phía còn lại mới có quyền duyệt yêu cầu hủy này.');
    }

    if (approve) {
      await tx.errandOrder.update({
        where: { id: orderId },
        data: { status: 'CANCELLED' },
      });

      const refundedUser = await tx.user.update({
        where: { id: order.requesterId },
        data: { ucBalance: { increment: order.totalUc } },
        select: { ucBalance: true },
      });

      await tx.ucLedger.create({
        data: {
          userId: order.requesterId,
          amountUc: order.totalUc,
          balanceAfter: refundedUser.ucBalance,
          type: 'ERRAND_REFUND',
          description: `Hoàn UC do hai bên đồng ý hủy đơn: ${order.title}`,
          referenceId: order.id,
        },
      });
      return 'Đã đồng ý hủy đơn và hoàn xu UC cho người đăng.';
    }

    await tx.errandOrder.update({
      where: { id: orderId },
      data: {
        status: 'IN_PROGRESS',
        cancelRequestedBy: null,
        cancelReason: null,
      },
    });
    return 'Đã từ chối yêu cầu hủy, đơn tiếp tục được thực hiện.';
  });
}

async function completeErrandOrder(userId, orderIdInput) {
  const uid = Number(userId);
  const orderId = Number(orderIdInput);

  if (!Number.isInteger(orderId) || orderId <= 0) {
    throw createHttpError(400, 'Mã đơn không hợp lệ.');
  }

  return prisma.$transaction(async (tx) => {
    const order = await tx.errandOrder.findUnique({ where: { id: orderId } });
    if (!order) {
      throw createHttpError(404, 'Không tìm thấy đơn nhờ đi hộ.');
    }
    if (order.requesterId !== uid) {
      throw createHttpError(403, 'Chỉ người đăng yêu cầu mới có thể xác nhận giao hàng & giải ngân.');
    }
    if (!order.runnerId || (order.status !== 'IN_PROGRESS' && order.status !== 'CANCEL_REQUESTED')) {
      throw createHttpError(400, 'Đơn hàng chưa có runner hoặc không thể hoàn tất.');
    }

    await tx.errandOrder.update({
      where: { id: orderId },
      data: { status: 'COMPLETED' },
    });

    const updatedRunner = await tx.user.update({
      where: { id: order.runnerId },
      data: { ucBalance: { increment: order.totalUc } },
      select: { ucBalance: true },
    });

    await tx.ucLedger.create({
      data: {
        userId: order.runnerId,
        amountUc: order.totalUc,
        balanceAfter: updatedRunner.ucBalance,
        type: 'ERRAND_PAYOUT',
        description: `Nhận tiền công + tip đơn nhờ đi hộ: ${order.title}`,
        referenceId: order.id,
      },
    });
  });
}

module.exports = {
  listErrandsOverview,
  createErrandOrder,
  acceptErrandOrder,
  requestCancelErrand,
  resolveCancelErrand,
  completeErrandOrder,
};
