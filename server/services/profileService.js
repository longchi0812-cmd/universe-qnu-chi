const fs = require('node:fs');
const path = require('node:path');
const prisma = require('../prismaClient');

const ALLOWED_GENDERS = new Set(['Nam', 'Nữ', 'Khác']);

const USER_PROFILE_SELECT = {
  id: true,
  studentId: true,
  email: true,
  fullName: true,
  major: true,
  avatarUrl: true,
  coverUrl: true,
  hometown: true,
  dateOfBirth: true,
  gender: true,
  showEmail: true,
  showHometown: true,
  showDateOfBirth: true,
  ucBalance: true,
  role: true,
  createdAt: true,
};

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function removeOldLocalUpload(relativeUrl) {
  if (!relativeUrl || !relativeUrl.startsWith('/uploads/profiles/')) return;
  const filename = path.basename(relativeUrl);
  const fullPath = path.join(__dirname, '..', 'uploads', 'profiles', filename);
  fs.unlink(fullPath, () => {});
}

async function getMyProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: Number(userId) },
    select: USER_PROFILE_SELECT,
  });
  if (!user) {
    throw createHttpError(404, 'Không tìm thấy thông tin hồ sơ.');
  }
  return user;
}

async function getPublicProfile(targetUserId, viewerUserId) {
  const id = Number(targetUserId);
  if (!Number.isInteger(id) || id <= 0) {
    throw createHttpError(400, 'ID người dùng không hợp lệ.');
  }

  const user = await prisma.user.findUnique({
    where: { id },
    select: USER_PROFILE_SELECT,
  });
  if (!user) {
    throw createHttpError(404, 'Không tìm thấy người dùng.');
  }

  if (Number(viewerUserId) === id) {
    return user;
  }

  return {
    ...user,
    email: user.showEmail ? user.email : null,
    hometown: user.showHometown ? user.hometown : null,
    dateOfBirth: user.showDateOfBirth ? user.dateOfBirth : null,
  };
}

async function updateMyProfile(userId, payload) {
  const normalizedFullName =
    typeof payload.fullName === 'string'
      ? payload.fullName.trim().replace(/\s+/g, ' ')
      : '';
  const normalizedEmail =
    typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const normalizedMajor =
    typeof payload.major === 'string'
      ? payload.major.trim().replace(/\s+/g, ' ')
      : '';
  const normalizedHometown =
    typeof payload.hometown === 'string'
      ? payload.hometown.trim().replace(/\s+/g, ' ')
      : '';
  const normalizedGender =
    typeof payload.gender === 'string' ? payload.gender.trim() : '';

  if (!normalizedFullName) {
    throw createHttpError(400, 'Họ và tên không được để trống.');
  }
  if (!/^\p{L}+(?:\s+\p{L}+)*$/u.test(normalizedFullName)) {
    throw createHttpError(400, 'Họ và tên chỉ được chứa chữ cái và khoảng trắng.');
  }
  if (!normalizedFullName.split(' ').every((w) => /^\p{Lu}/u.test(w))) {
    throw createHttpError(
      400,
      'Họ và tên phải viết hoa chữ cái đầu mỗi từ (vd: Nguyễn Văn An).'
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw createHttpError(400, 'Địa chỉ email không hợp lệ.');
  }

  if (normalizedMajor && !/^\p{L}+(?:\s+\p{L}+)*$/u.test(normalizedMajor)) {
    throw createHttpError(400, 'Ngành học chỉ được chứa chữ cái và khoảng trắng.');
  }

  if (normalizedHometown.length > 100) {
    throw createHttpError(400, 'Quê quán không được vượt quá 100 ký tự.');
  }

  if (normalizedGender && !ALLOWED_GENDERS.has(normalizedGender)) {
    throw createHttpError(400, 'Giới tính chỉ được chọn Nam, Nữ hoặc Khác.');
  }

  let parsedDob = null;
  if (payload.dateOfBirth) {
    const d = new Date(payload.dateOfBirth);
    if (Number.isNaN(d.getTime())) {
      throw createHttpError(400, 'Ngày sinh không hợp lệ.');
    }
    if (d.getTime() > Date.now()) {
      throw createHttpError(400, 'Ngày sinh không được lớn hơn ngày hiện tại.');
    }
    parsedDob = d;
  }

  const privacyUpdates = {};
  if (typeof payload.showEmail === 'boolean') privacyUpdates.showEmail = payload.showEmail;
  if (typeof payload.showHometown === 'boolean') privacyUpdates.showHometown = payload.showHometown;
  if (typeof payload.showDateOfBirth === 'boolean') privacyUpdates.showDateOfBirth = payload.showDateOfBirth;

  const updatedUser = await prisma.$transaction(async (tx) => {
    const existingEmail = await tx.user.findFirst({
      where: {
        email: normalizedEmail,
        NOT: { id: Number(userId) },
      },
      select: { id: true },
    });

    if (existingEmail) {
      throw createHttpError(409, 'Email này đã được sử dụng bởi tài khoản khác.');
    }

    return tx.user.update({
      where: { id: Number(userId) },
      data: {
        fullName: normalizedFullName,
        email: normalizedEmail,
        major: normalizedMajor || null,
        hometown: normalizedHometown || null,
        dateOfBirth: parsedDob,
        gender: normalizedGender || null,
        ...privacyUpdates,
      },
      select: USER_PROFILE_SELECT,
    });
  });

  return updatedUser;
}

async function updateProfileMedia(userId, mediaType, publicUrl) {
  if (mediaType !== 'avatar' && mediaType !== 'cover') {
    throw createHttpError(400, 'Loại ảnh không hợp lệ (chỉ nhận avatar hoặc cover).');
  }

  const { updatedUser, previousUrl } = await prisma.$transaction(async (tx) => {
    const current = await tx.user.findUnique({
      where: { id: Number(userId) },
      select: { avatarUrl: true, coverUrl: true },
    });

    if (!current) {
      throw createHttpError(404, 'Không tìm thấy tài khoản.');
    }

    const field = mediaType === 'avatar' ? 'avatarUrl' : 'coverUrl';
    const user = await tx.user.update({
      where: { id: Number(userId) },
      data: { [field]: publicUrl },
      select: USER_PROFILE_SELECT,
    });

    return { updatedUser: user, previousUrl: current[field] };
  });

  if (previousUrl && previousUrl !== publicUrl) {
    removeOldLocalUpload(previousUrl);
  }

  return updatedUser;
}

module.exports = {
  getMyProfile,
  getPublicProfile,
  updateMyProfile,
  updateProfileMedia,
};
