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
async function registerStudent({ username, password, email, fullName, major }) {
  const normalizedUsername = typeof username === 'string' ? username.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const normalizedFullName = typeof fullName === 'string' ? fullName.trim() : '';
  const normalizedMajor = typeof major === 'string' ? major.trim() : '';

  if (!normalizedUsername || !password || !normalizedEmail || !normalizedFullName || !normalizedMajor) {
    throw createHttpError(400, 'Vui lòng nhập đầy đủ tên đăng nhập, mật khẩu, email, họ tên và ngành học.');
  }

  if (!/^[a-zA-Z0-9_.]{3,30}$/.test(normalizedUsername)) {
    throw createHttpError(
      400,
      'Tên đăng nhập phải dài từ 3 đến 30 ký tự và chỉ gồm chữ cái, số, dấu gạch dưới (_) hoặc dấu chấm (.).'
    );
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
    const existingUsername = await tx.user.findUnique({
      where: { username: normalizedUsername },
      select: { id: true },
    });
    if (existingUsername) {
      throw createHttpError(409, 'Tên đăng nhập đã tồn tại trong hệ thống.');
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
        username: normalizedUsername,
        email: normalizedEmail,
        passwordHash,
        fullName: normalizedFullName,
        major: normalizedMajor,
        ucBalance: INITIAL_UC_BALANCE,
      },
      select: {
        id: true,
        username: true,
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
