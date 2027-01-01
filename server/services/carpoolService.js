const prisma = require('../prismaClient');

const PUBLIC_USER_SELECT = {
  id: true,
  fullName: true,
  studentId: true,
  gender: true,
};

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function isFemaleGender(gender) {
  if (typeof gender !== 'string') return false;
  const g = gender.trim().toLowerCase();
  return g === 'nữ' || g === 'nu' || g === 'female';
}

function parseOptionalCoord(val) {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

async function listCarpoolOverview(currentUserId, filter = 'ALL') {
  const uid = Number(currentUserId);
  const normalizedFilter = typeof filter === 'string' ? filter.trim().toUpperCase() : 'ALL';

  let whereClause;
  if (normalizedFilter === 'OPEN') {
    whereClause = { status: 'OPEN' };
  } else if (normalizedFilter === 'MY_TRIPS') {
    whereClause = {
      OR: [{ passengerId: uid }, { driverId: uid }],
    };
  }

  const [user, requests] = await Promise.all([
    prisma.user.findUnique({
      where: { id: uid },
      select: { ucBalance: true },
    }),
    prisma.carpoolRequest.findMany({
      where: whereClause,
      include: {
        passenger: { select: PUBLIC_USER_SELECT },
        driver: { select: PUBLIC_USER_SELECT },
        offers: {
          include: {
            driver: { select: PUBLIC_USER_SELECT },
          },
          orderBy: { priceUc: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  return {
    ucBalance: user?.ucBalance ?? 0,
    requests,
  };
}

async function createCarpoolRequest(userId, payload) {
  const uid = Number(userId);
  const pickupAddress =
    typeof payload.pickupAddress === 'string' ? payload.pickupAddress.trim() : '';
  const dropoffAddress =
    typeof payload.dropoffAddress === 'string' ? payload.dropoffAddress.trim() : '';
  const departureTime =
    typeof payload.departureTime === 'string' ? payload.departureTime.trim() : '';
  const note = typeof payload.note === 'string' ? payload.note.trim() : '';
  const femaleOnly = Boolean(payload.femaleOnly);

  if (!pickupAddress || !dropoffAddress || !departureTime) {
    throw createHttpError(
      400,
      'Vui lòng nhập đầy đủ điểm đón, điểm đến và thời gian xuất phát.'
    );
  }

  return prisma.carpoolRequest.create({
    data: {
      passengerId: uid,
      pickupAddress,
      dropoffAddress,
      pickupLat: parseOptionalCoord(payload.pickupLat),
      pickupLng: parseOptionalCoord(payload.pickupLng),
      dropoffLat: parseOptionalCoord(payload.dropoffLat),
      dropoffLng: parseOptionalCoord(payload.dropoffLng),
      departureTime,
      femaleOnly,
      note: note || null,
      status: 'OPEN',
    },
  });
}

async function submitCarpoolOffer(driverIdInput, requestIdInput, payload) {
  const driverId = Number(driverIdInput);
  const requestId = Number(requestIdInput);
  const priceUc = Number(payload.priceUc);
  const message = typeof payload.message === 'string' ? payload.message.trim() : '';

  if (!Number.isInteger(requestId) || requestId <= 0) {
    throw createHttpError(400, 'Mã chuyến đi không hợp lệ.');
  }
  if (!Number.isInteger(priceUc) || priceUc <= 0) {
    throw createHttpError(400, 'Giá đề xuất phải là số nguyên tối thiểu 1 UC.');
  }

  const [request, driver] = await Promise.all([
    prisma.carpoolRequest.findUnique({ where: { id: requestId } }),
    prisma.user.findUnique({
      where: { id: driverId },
      select: { id: true, gender: true },
    }),
  ]);

  if (!request) {
    throw createHttpError(404, 'Không tìm thấy yêu cầu đi chung xe.');
  }
  if (request.passengerId === driverId) {
    throw createHttpError(400, 'Bạn không thể gửi đề xuất cho chuyến đi của chính mình.');
  }
  if (request.status !== 'OPEN') {
    throw createHttpError(409, 'Chuyến đi này đã ghép tài xế hoặc đã kết thúc.');
  }
  if (request.femaleOnly && !isFemaleGender(driver?.gender)) {
    throw createHttpError(
      403,
      'Chuyến đi này bật chế độ "Chỉ ghép nữ" (vui lòng cập nhật giới tính Nữ trong Hồ sơ cá nhân).'
    );
  }

  return prisma.carpoolOffer.upsert({
    where: {
      requestId_driverId: { requestId, driverId },
    },
    update: {
      priceUc,
      message: message || null,
      status: 'PENDING',
    },
    create: {
      requestId,
      driverId,
      priceUc,
      message: message || null,
      status: 'PENDING',
    },
  });
}

async function acceptCarpoolOffer(passengerIdInput, offerIdInput) {
  const passengerId = Number(passengerIdInput);
  const offerId = Number(offerIdInput);

  if (!Number.isInteger(offerId) || offerId <= 0) {
    throw createHttpError(400, 'Mã đề xuất giá không hợp lệ.');
  }

  return prisma.$transaction(async (tx) => {
    const offer = await tx.carpoolOffer.findUnique({
      where: { id: offerId },
      include: { request: true },
    });

    if (!offer) {
      throw createHttpError(404, 'Không tìm thấy đề xuất giá.');
    }
    if (offer.request.passengerId !== passengerId) {
      throw createHttpError(403, 'Chỉ hành khách tạo chuyến mới có quyền chọn tài xế.');
    }
    if (offer.request.status !== 'OPEN') {
      throw createHttpError(409, 'Chuyến đi này đã ghép tài xế trước đó.');
    }

    const debit = await tx.user.updateMany({
      where: {
        id: passengerId,
        ucBalance: { gte: offer.priceUc },
      },
      data: {
        ucBalance: { decrement: offer.priceUc },
      },
    });

    if (debit.count === 0) {
      throw createHttpError(
        400,
        `Số dư ví UC không đủ để tạm khóa ${offer.priceUc} UC cho chuyến đi.`
      );
    }

    const updatedPassenger = await tx.user.findUnique({
      where: { id: passengerId },
      select: { ucBalance: true },
    });

    await tx.carpoolOffer.update({
      where: { id: offerId },
      data: { status: 'ACCEPTED' },
    });

    await tx.carpoolOffer.updateMany({
      where: {
        requestId: offer.requestId,
        id: { not: offerId },
      },
      data: { status: 'REJECTED' },
    });

    await tx.carpoolRequest.update({
      where: { id: offer.requestId },
      data: {
        status: 'MATCHED',
        driverId: offer.driverId,
        agreedPriceUc: offer.priceUc,
      },
    });

    await tx.ucLedger.create({
      data: {
        userId: passengerId,
        amountUc: -offer.priceUc,
        balanceAfter: updatedPassenger.ucBalance,
        type: 'CARPOOL_ESCROW',
        description: `Tạm khóa UC đi chung xe: ${offer.request.pickupAddress} → ${offer.request.dropoffAddress}`,
        referenceId: offer.requestId,
      },
    });
  });
}

async function completeCarpoolTrip(passengerIdInput, requestIdInput) {
  const passengerId = Number(passengerIdInput);
  const requestId = Number(requestIdInput);

  if (!Number.isInteger(requestId) || requestId <= 0) {
    throw createHttpError(400, 'Mã chuyến đi không hợp lệ.');
  }

  return prisma.$transaction(async (tx) => {
    const request = await tx.carpoolRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw createHttpError(404, 'Không tìm thấy chuyến đi.');
    }
    if (request.passengerId !== passengerId) {
      throw createHttpError(403, 'Chỉ hành khách mới có thể xác nhận hoàn tất chuyến đi.');
    }
    if (request.status !== 'MATCHED' || !request.driverId) {
      throw createHttpError(400, 'Chuyến đi chưa ở trạng thái đã ghép tài xế.');
    }

    await tx.carpoolRequest.update({
      where: { id: requestId },
      data: { status: 'COMPLETED' },
    });

    const updatedDriver = await tx.user.update({
      where: { id: request.driverId },
      data: { ucBalance: { increment: request.agreedPriceUc } },
      select: { ucBalance: true },
    });

    await tx.ucLedger.create({
      data: {
        userId: request.driverId,
        amountUc: request.agreedPriceUc,
        balanceAfter: updatedDriver.ucBalance,
        type: 'CARPOOL_PAYOUT',
        description: `Hoàn tất chuyến đi chung: ${request.pickupAddress} → ${request.dropoffAddress}`,
        referenceId: request.id,
      },
    });
  });
}

module.exports = {
  listCarpoolOverview,
  createCarpoolRequest,
  submitCarpoolOffer,
  acceptCarpoolOffer,
  completeCarpoolTrip,
};
