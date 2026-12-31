const bcrypt = require('bcrypt');
const prisma = require('../prismaClient');

const SALT_ROUNDS = 10;
const INITIAL_UC_BALANCE = 250;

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
      select: {
        id: true,
        studentId: true,
        email: true,
        fullName: true,
        major: true,
        ucBalance: true,
        role: true,
        createdAt: true,
      },
    });
  });

  return createdUser;
}

module.exports = {
  registerStudent,
  validatePasswordStrength,
};
