const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
const prisma = require('../prismaClient');
const { signToken } = require('../utils/jwt');
const { sendOtpEmail } = require('../utils/mailer');

const SALT_ROUNDS = 10;
const INITIAL_UC_BALANCE = 250;
const BCRYPT_PREFIX_REGEX = /^\$2[aby]\$\d{2}\$/;
const OTP_EXPIRES_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;

const USER_PUBLIC_SELECT = {
  id: true,
  studentId: true,
  email: true,
  fullName: true,
  major: true,
  avatarUrl: true,
  ucBalance: true,
  role: true,
  createdAt: true,
};

/**
 * Tạo lỗi nghiệp vụ có gắn HTTP status code.
 */
function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/**
 * Kiểm tra độ mạnh mật khẩu theo chuẩn bảo mật:
 * tối thiểu 8 ký tự, có chữ hoa, chữ thường, chữ số và ký tự đặc biệt.
 */
function validatePasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Mật khẩu phải có ít nhất 8 ký tự.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Mật khẩu phải chứa ít nhất 1 chữ cái in hoa.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Mật khẩu phải chứa ít nhất 1 chữ cái thường.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Mật khẩu phải chứa ít nhất 1 chữ số.';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Mật khẩu phải chứa ít nhất 1 ký tự đặc biệt.';
  }
  return null;
}

/**
 * Đăng ký tài khoản sinh viên mới và cấp sẵn 250 xu UC khởi tạo.
 */
async function registerStudent({ studentId, password, email, fullName, major }) {
  const normalizedStudentId = typeof studentId === 'string' ? studentId.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const normalizedFullName =
    typeof fullName === 'string' ? fullName.trim().replace(/\s+/g, ' ') : '';
  const normalizedMajor =
    typeof major === 'string' ? major.trim().replace(/\s+/g, ' ') : '';

  if (!normalizedStudentId || !password || !normalizedEmail || !normalizedFullName || !normalizedMajor) {
    throw createHttpError(400, 'Vui lòng nhập đầy đủ mã sinh viên, mật khẩu, email, họ tên và ngành học.');
  }

  if (!/^\d{10}$/.test(normalizedStudentId)) {
    throw createHttpError(400, 'Mã sinh viên phải gồm đúng 10 chữ số.');
  }

  if (!/^\p{L}+(?:\s+\p{L}+)*$/u.test(normalizedFullName)) {
    throw createHttpError(400, 'Họ và tên chỉ được chứa chữ cái và khoảng trắng.');
  }

  if (!/^\p{L}+(?:\s+\p{L}+)*$/u.test(normalizedMajor)) {
    throw createHttpError(400, 'Ngành học chỉ được chứa chữ cái và khoảng trắng.');
  }

  const isTitleCase = normalizedFullName
    .split(' ')
    .every((word) => /^\p{Lu}/u.test(word));
  if (!isTitleCase) {
    throw createHttpError(400, 'Họ và tên phải viết hoa chữ cái đầu mỗi từ (vd: Nguyễn Văn An).');
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw createHttpError(400, 'Địa chỉ email không hợp lệ.');
  }

  const passwordError = validatePasswordStrength(password);
  if (passwordError) {
    throw createHttpError(400, passwordError);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const createdUser = await prisma.$transaction(async (tx) => {
    const existingStudentId = await tx.user.findUnique({
      where: { studentId: normalizedStudentId },
      select: { id: true },
    });
    if (existingStudentId) {
      throw createHttpError(409, 'Mã sinh viên đã tồn tại trong hệ thống.');
    }

    const existingEmail = await tx.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (existingEmail) {
      throw createHttpError(409, 'Email đã được sử dụng cho tài khoản khác.');
    }

    return tx.user.create({
      data: {
        studentId: normalizedStudentId,
        email: normalizedEmail,
        passwordHash,
        fullName: normalizedFullName,
        major: normalizedMajor,
        ucBalance: INITIAL_UC_BALANCE,
      },
      select: USER_PUBLIC_SELECT,
    });
  });

  return createdUser;
}

function verifyLegacyPassword(plainPassword, storedHash) {
  if (plainPassword === storedHash) return true;
  const sha256 = crypto.createHash('sha256').update(plainPassword).digest('hex');
  return sha256 === storedHash;
}

function buildAuthResponse(user) {
  const token = signToken({
    sub: user.id,
    role: user.role,
    studentId: user.studentId || null,
  });
  return { token, user };
}

/**
 * Đăng nhập bằng Mã sinh viên/Email và mật khẩu.
 * Tự động nâng cấp mật khẩu cũ chưa mã hóa bcrypt sang bcrypt khi đăng nhập thành công.
 */
async function loginWithCredentials({ identifier, password }) {
  const normalizedIdentifier = typeof identifier === 'string' ? identifier.trim() : '';
  if (!normalizedIdentifier || !password) {
    throw createHttpError(400, 'Vui lòng nhập mã sinh viên (hoặc email) và mật khẩu.');
  }

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { studentId: normalizedIdentifier },
        { email: normalizedIdentifier.toLowerCase() },
      ],
    },
  });

  if (!user) {
    throw createHttpError(401, 'Mã sinh viên/email hoặc mật khẩu không chính xác.');
  }

  if (!user.passwordHash) {
    throw createHttpError(
      401,
      'Tài khoản này sử dụng đăng nhập Google. Vui lòng chọn "Đăng nhập với Google".'
    );
  }

  const isBcrypt = BCRYPT_PREFIX_REGEX.test(user.passwordHash);
  let authenticatedUser = null;

  if (isBcrypt) {
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw createHttpError(401, 'Mã sinh viên/email hoặc mật khẩu không chính xác.');
    }
    authenticatedUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: USER_PUBLIC_SELECT,
    });
  } else {
    if (!verifyLegacyPassword(password, user.passwordHash)) {
      throw createHttpError(401, 'Mã sinh viên/email hoặc mật khẩu không chính xác.');
    }
    const upgradedHash = await bcrypt.hash(password, SALT_ROUNDS);
    authenticatedUser = await prisma.$transaction(async (tx) =>
      tx.user.update({
        where: { id: user.id },
        data: { passwordHash: upgradedHash },
        select: USER_PUBLIC_SELECT,
      })
    );
  }

  return buildAuthResponse(authenticatedUser);
}

/**
 * Tạo URL chuyển hướng Google OAuth2.
 */
function getGoogleAuthUrl() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/auth/google/callback';

  if (!clientId) {
    throw createHttpError(
      500,
      'Chưa cấu hình Google OAuth2 (GOOGLE_CLIENT_ID) trên máy chủ.'
    );
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'select_account',
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/**
 * Đổi mã code Google OAuth2 lấy thông tin người dùng, tạo/cập nhật user và cấp JWT.
 */
async function loginWithGoogleCode(code) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/auth/google/callback';

  if (!clientId || !clientSecret) {
    throw createHttpError(
      500,
      'Chưa cấu hình đầy đủ GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET.'
    );
  }

  if (!code) {
    throw createHttpError(400, 'Thiếu mã xác thực từ Google.');
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw createHttpError(401, 'Không thể xác thực mã đăng nhập Google.');
  }

  const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const profile = await profileRes.json();

  if (!profileRes.ok || !profile.email || !profile.sub) {
    throw createHttpError(401, 'Không thể lấy thông tin tài khoản từ Google.');
  }

  const normalizedEmail = profile.email.trim().toLowerCase();
  const displayName = (profile.name || normalizedEmail.split('@')[0]).trim();

  const user = await prisma.$transaction(async (tx) => {
    const existingUser = await tx.user.findFirst({
      where: {
        OR: [{ googleId: profile.sub }, { email: normalizedEmail }],
      },
    });

    if (existingUser) {
      return tx.user.update({
        where: { id: existingUser.id },
        data: {
          googleId: existingUser.googleId || profile.sub,
          avatarUrl: profile.picture || existingUser.avatarUrl,
        },
        select: USER_PUBLIC_SELECT,
      });
    }

    return tx.user.create({
      data: {
        email: normalizedEmail,
        googleId: profile.sub,
        fullName: displayName,
        avatarUrl: profile.picture || null,
        ucBalance: INITIAL_UC_BALANCE,
      },
      select: USER_PUBLIC_SELECT,
    });
  });

  return buildAuthResponse(user);
}

async function getCurrentUser(userId) {
  const user = await prisma.user.findUnique({
    where: { id: Number(userId) },
    select: USER_PUBLIC_SELECT,
  });
  if (!user) {
    throw createHttpError(404, 'Không tìm thấy thông tin tài khoản.');
  }
  return user;
}

function hashOtpCode(otpCode) {
  return crypto.createHash('sha256').update(String(otpCode)).digest('hex');
}

/**
 * Gửi mã OTP đặt lại mật khẩu tới email người dùng.
 */
async function requestPasswordResetOtp(email) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw createHttpError(400, 'Địa chỉ email không hợp lệ.');
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true },
  });

  if (!user) {
    return {
      sent: false,
      message: 'Nếu email tồn tại trong hệ thống, mã OTP đã được gửi đến hộp thư của bạn.',
    };
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const otpHash = hashOtpCode(otpCode);
  const expiresAt = new Date(Date.now() + OTP_EXPIRES_MINUTES * 60 * 1000);

  const createdOtp = await prisma.$transaction(async (tx) => {
    await tx.passwordResetOtp.updateMany({
      where: { email: normalizedEmail, usedAt: null },
      data: { usedAt: new Date() },
    });

    return tx.passwordResetOtp.create({
      data: {
        email: normalizedEmail,
        otpHash,
        expiresAt,
      },
    });
  });

  try {
    await sendOtpEmail(normalizedEmail, otpCode);
  } catch (err) {
    await prisma.passwordResetOtp.update({
      where: { id: createdOtp.id },
      data: { usedAt: new Date() },
    });
    if (err.status) throw err;
    console.error('Send OTP email error:', err);
    throw createHttpError(500, 'Không thể gửi email OTP. Vui lòng kiểm tra cấu hình SMTP.');
  }

  return {
    sent: true,
    message: 'Nếu email tồn tại trong hệ thống, mã OTP đã được gửi đến hộp thư của bạn.',
  };
}

/**
 * Kiểm tra tính hợp lệ của mã OTP đặt lại mật khẩu.
 */
async function validateOtpRecord(tx, email, otp) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const normalizedOtp = typeof otp === 'string' ? otp.trim() : '';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw createHttpError(400, 'Địa chỉ email không hợp lệ.');
  }
  if (!/^\d{6}$/.test(normalizedOtp)) {
    throw createHttpError(400, 'Mã OTP phải gồm đúng 6 chữ số.');
  }

  const record = await tx.passwordResetOtp.findFirst({
    where: { email: normalizedEmail, usedAt: null },
    orderBy: { createdAt: 'desc' },
  });

  if (!record) {
    throw createHttpError(400, 'Mã OTP không tồn tại hoặc đã được sử dụng.');
  }

  if (record.expiresAt.getTime() < Date.now()) {
    throw createHttpError(400, 'Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới.');
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    throw createHttpError(400, 'Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã mới.');
  }

  if (hashOtpCode(normalizedOtp) !== record.otpHash) {
    await tx.passwordResetOtp.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    throw createHttpError(400, 'Mã OTP không chính xác.');
  }

  return { record, normalizedEmail };
}

async function verifyResetOtp({ email, otp }) {
  await prisma.$transaction(async (tx) => {
    await validateOtpRecord(tx, email, otp);
  });
  return { message: 'Mã OTP hợp lệ.' };
}

/**
 * Đặt lại mật khẩu mới sau khi xác minh OTP thành công.
 */
async function resetPasswordWithOtp({ email, otp, newPassword }) {
  const passwordError = validatePasswordStrength(newPassword);
  if (passwordError) {
    throw createHttpError(400, passwordError);
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    const { record, normalizedEmail } = await validateOtpRecord(tx, email, otp);

    const user = await tx.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (!user) {
      throw createHttpError(404, 'Không tìm thấy tài khoản tương ứng.');
    }

    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    await tx.passwordResetOtp.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
  });

  return {
    message: 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.',
  };
}

module.exports = {
  registerStudent,
  loginWithCredentials,
  getGoogleAuthUrl,
  loginWithGoogleCode,
  getCurrentUser,
  requestPasswordResetOtp,
  verifyResetOtp,
  resetPasswordWithOtp,
  validatePasswordStrength,
};
