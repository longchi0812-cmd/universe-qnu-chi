const prisma = require('../prismaClient');

const DEFAULT_CAMPUS_LAT = 13.759;
const DEFAULT_CAMPUS_LNG = 109.219;
const DEFAULT_CAMPUS_RADIUS_METERS = 500;

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function getCampusConfig() {
  const lat = Number(process.env.CAMPUS_LAT) || DEFAULT_CAMPUS_LAT;
  const lng = Number(process.env.CAMPUS_LNG) || DEFAULT_CAMPUS_LNG;
  const radiusMeters =
    Number(process.env.CAMPUS_RADIUS_METERS) || DEFAULT_CAMPUS_RADIUS_METERS;
  return { lat, lng, radiusMeters };
}

/**
 * Tính khoảng cách giữa 2 tọa độ GPS bằng công thức Haversine (đơn vị: mét).
 */
function calculateDistanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function getStartOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
}

/**
 * Thực hiện check-in GPS tại khuôn viên trường ĐH Quy Nhơn.
 */
async function checkInCampus(userId, { latitude, longitude, note }) {
  const lat = Number(latitude);
  const lng = Number(longitude);

  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw createHttpError(400, 'Vĩ độ (latitude) không hợp lệ.');
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw createHttpError(400, 'Kinh độ (longitude) không hợp lệ.');
  }

  const normalizedNote = typeof note === 'string' ? note.trim() : '';
  if (normalizedNote.length > 200) {
    throw createHttpError(400, 'Ghi chú check-in không được vượt quá 200 ký tự.');
  }

  const campus = getCampusConfig();
  const distanceMeters = calculateDistanceMeters(lat, lng, campus.lat, campus.lng);

  if (distanceMeters > campus.radiusMeters) {
    throw createHttpError(
      400,
      `Bạn đang cách trường ${distanceMeters}m (vượt quá bán kính cho phép ${campus.radiusMeters}m).`
    );
  }

  const startOfToday = getStartOfToday();

  const checkIn = await prisma.$transaction(async (tx) => {
    const existingToday = await tx.campusCheckIn.findFirst({
      where: {
        userId: Number(userId),
        createdAt: { gte: startOfToday },
      },
      select: { id: true },
    });

    if (existingToday) {
      throw createHttpError(409, 'Bạn đã check-in tại trường trong ngày hôm nay rồi.');
    }

    return tx.campusCheckIn.create({
      data: {
        userId: Number(userId),
        latitude: lat,
        longitude: lng,
        distanceMeters,
        note: normalizedNote || null,
      },
    });
  });

  return { checkIn, distanceMeters, campus };
}

async function getMyCheckIns(userId) {
  const startOfToday = getStartOfToday();
  const [history, todayRecord] = await Promise.all([
    prisma.campusCheckIn.findMany({
      where: { userId: Number(userId) },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
    prisma.campusCheckIn.findFirst({
      where: {
        userId: Number(userId),
        createdAt: { gte: startOfToday },
      },
      select: { id: true, createdAt: true, distanceMeters: true },
    }),
  ]);

  return {
    checkedInToday: Boolean(todayRecord),
    todayCheckIn: todayRecord,
    campus: getCampusConfig(),
    history,
  };
}

async function listMembers(query, currentUserId) {
  const keyword = typeof query === 'string' ? query.trim() : '';

  const where = keyword
    ? {
        OR: [
          { fullName: { contains: keyword } },
          { studentId: { contains: keyword } },
          { major: { contains: keyword } },
        ],
      }
    : {};

  const members = await prisma.user.findMany({
    where,
    orderBy: [{ reputationScore: 'desc' }, { reputationCount: 'desc' }, { id: 'asc' }],
    take: 30,
    select: {
      id: true,
      studentId: true,
      fullName: true,
      major: true,
      avatarUrl: true,
      reputationScore: true,
      reputationCount: true,
    },
  });

  return members.map((m) => ({
    ...m,
    isSelf: m.id === Number(currentUserId),
  }));
}

async function getMemberReviews(targetUserId) {
  const id = Number(targetUserId);
  if (!Number.isInteger(id) || id <= 0) {
    throw createHttpError(400, 'ID thành viên không hợp lệ.');
  }

  const targetUser = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      studentId: true,
      fullName: true,
      major: true,
      avatarUrl: true,
      reputationScore: true,
      reputationCount: true,
    },
  });

  if (!targetUser) {
    throw createHttpError(404, 'Không tìm thấy thành viên.');
  }

  const reviews = await prisma.reputationReview.findMany({
    where: { targetUserId: id },
    orderBy: { updatedAt: 'desc' },
    take: 20,
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      updatedAt: true,
      reviewer: {
        select: {
          id: true,
          fullName: true,
          studentId: true,
          avatarUrl: true,
        },
      },
    },
  });

  return { targetUser, reviews };
}

/**
 * Chấm điểm (1-5 sao) và nhận xét độ uy tín cho thành viên khác.
 */
async function submitReputationReview(reviewerId, { targetUserId, rating, comment }) {
  const targetId = Number(targetUserId);
  const parsedRating = Number(rating);
  const normalizedComment = typeof comment === 'string' ? comment.trim() : '';

  if (!Number.isInteger(targetId) || targetId <= 0) {
    throw createHttpError(400, 'ID thành viên được đánh giá không hợp lệ.');
  }
  if (targetId === Number(reviewerId)) {
    throw createHttpError(400, 'Bạn không thể tự đánh giá uy tín của chính mình.');
  }
  if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
    throw createHttpError(400, 'Điểm uy tín phải là số nguyên từ 1 đến 5 sao.');
  }
  if (!normalizedComment) {
    throw createHttpError(400, 'Vui lòng nhập nội dung nhận xét.');
  }
  if (normalizedComment.length > 300) {
    throw createHttpError(400, 'Nội dung nhận xét tối đa 300 ký tự.');
  }

  return prisma.$transaction(async (tx) => {
    const targetExists = await tx.user.findUnique({
      where: { id: targetId },
      select: { id: true },
    });
    if (!targetExists) {
      throw createHttpError(404, 'Không tìm thấy thành viên cần đánh giá.');
    }

    const review = await tx.reputationReview.upsert({
      where: {
        reviewerId_targetUserId: {
          reviewerId: Number(reviewerId),
          targetUserId: targetId,
        },
      },
      update: {
        rating: parsedRating,
        comment: normalizedComment,
      },
      create: {
        reviewerId: Number(reviewerId),
        targetUserId: targetId,
        rating: parsedRating,
        comment: normalizedComment,
      },
    });

    const stats = await tx.reputationReview.aggregate({
      where: { targetUserId: targetId },
      _avg: { rating: true },
      _count: { rating: true },
    });

    const avgScore = Number((stats._avg.rating ?? 5.0).toFixed(2));
    const totalCount = stats._count.rating;

    const updatedTarget = await tx.user.update({
      where: { id: targetId },
      data: {
        reputationScore: avgScore,
        reputationCount: totalCount,
      },
      select: {
        id: true,
        studentId: true,
        fullName: true,
        major: true,
        avatarUrl: true,
        reputationScore: true,
        reputationCount: true,
      },
    });

    return { review, targetUser: updatedTarget };
  });
}

module.exports = {
  checkInCampus,
  getMyCheckIns,
  listMembers,
  getMemberReviews,
  submitReputationReview,
};
