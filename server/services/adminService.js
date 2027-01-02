const bcrypt = require('bcrypt');
const prisma = require('../prismaClient');
const { validatePasswordStrength } = require('./authService');

const SALT_ROUNDS = 10;
const ALLOWED_ROLES = new Set(['USER', 'STUDENT', 'ADMIN']);

const ADMIN_USER_SELECT = {
  id: true,
  studentId: true,
  email: true,
  fullName: true,
  major: true,
  role: true,
  ucBalance: true,
  reputationScore: true,
  createdAt: true,
};

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function getAdminOverview(query = '') {
  const keyword = typeof query === 'string' ? query.trim() : '';

  const userWhere = keyword
    ? {
        OR: [
          { fullName: { contains: keyword } },
          { studentId: { contains: keyword } },
          { email: { contains: keyword } },
          { major: { contains: keyword } },
        ],
      }
    : {};

  const [
    totalUsers,
    totalStudents,
    totalCourseClasses,
    totalEnrollments,
    invoices,
    totalReports,
    users,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: { not: 'ADMIN' } } }),
    prisma.courseClass.count(),
    prisma.courseEnrollment.count(),
    prisma.tuitionInvoice.findMany({
      select: { totalAmountVnd: true, paidAmountVnd: true, status: true },
    }),
    prisma.postReport.count(),
    prisma.user.findMany({
      where: userWhere,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: ADMIN_USER_SELECT,
    }),
  ]);

  const totalInvoices = invoices.length;
  const paidInvoices = invoices.filter(
    (inv) => inv.status === 'PAID' || inv.paidAmountVnd >= inv.totalAmountVnd
  ).length;
  const totalAmountVnd = invoices.reduce((s, inv) => s + inv.totalAmountVnd, 0);
  const paidAmountVnd = invoices.reduce((s, inv) => s + inv.paidAmountVnd, 0);
  const tuitionPaidRate =
    totalAmountVnd > 0
      ? Number(((paidAmountVnd / totalAmountVnd) * 100).toFixed(1))
      : totalInvoices > 0
      ? Number(((paidInvoices / totalInvoices) * 100).toFixed(1))
      : 0;

  return {
    stats: {
      totalUsers,
      totalStudents,
      totalCourseClasses,
      totalEnrollments,
      totalInvoices,
      paidInvoices,
      tuitionPaidRate,
      totalReports,
    },
    users,
  };
}

async function createUserByAdmin(payload) {
  const normalizedStudentId =
    typeof payload.studentId === 'string' ? payload.studentId.trim() : '';
  const normalizedEmail =
    typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const normalizedFullName =
    typeof payload.fullName === 'string'
      ? payload.fullName.trim().replace(/\s+/g, ' ')
      : '';
  const normalizedMajor =
    typeof payload.major === 'string'
      ? payload.major.trim().replace(/\s+/g, ' ')
      : '';
  const rawRole =
    typeof payload.role === 'string' ? payload.role.trim().toUpperCase() : 'USER';
  const role = ALLOWED_ROLES.has(rawRole) ? rawRole : 'USER';
  const ucBalance =
    payload.ucBalance !== undefined &&
    payload.ucBalance !== null &&
    payload.ucBalance !== ''
      ? Number(payload.ucBalance)
      : 250;

  if (!normalizedStudentId || !payload.password || !normalizedEmail || !normalizedFullName) {
    throw createHttpError(
      400,
      'Vui lòng nhập đầy đủ mã sinh viên, mật khẩu, email và họ tên.'
    );
  }
  if (!/^\d{10}$/.test(normalizedStudentId)) {
    throw createHttpError(400, 'Mã sinh viên phải gồm đúng 10 chữ số.');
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
  if (!Number.isInteger(ucBalance) || ucBalance < 0) {
    throw createHttpError(400, 'Số dư xu UC khởi tạo phải là số nguyên không âm.');
  }

  const passwordError = validatePasswordStrength(payload.password);
  if (passwordError) {
    throw createHttpError(400, passwordError);
  }

  const passwordHash = await bcrypt.hash(payload.password, SALT_ROUNDS);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findFirst({
      where: {
        OR: [{ studentId: normalizedStudentId }, { email: normalizedEmail }],
      },
      select: { studentId: true, email: true },
    });

    if (existing) {
      throw createHttpError(
        409,
        existing.studentId === normalizedStudentId
          ? 'Mã sinh viên đã tồn tại.'
          : 'Email đã tồn tại trong hệ thống.'
      );
    }

    return tx.user.create({
      data: {
        studentId: normalizedStudentId,
        email: normalizedEmail,
        passwordHash,
        fullName: normalizedFullName,
        major: normalizedMajor || null,
        role,
        ucBalance,
      },
      select: ADMIN_USER_SELECT,
    });
  });
}

async function updateUserRole(adminId, targetUserIdInput, roleInput) {
  const targetId = Number(targetUserIdInput);
  const role = typeof roleInput === 'string' ? roleInput.trim().toUpperCase() : '';

  if (!Number.isInteger(targetId) || targetId <= 0) {
    throw createHttpError(400, 'ID tài khoản không hợp lệ.');
  }
  if (!ALLOWED_ROLES.has(role)) {
    throw createHttpError(400, 'Quyền chỉ chấp nhận USER, STUDENT hoặc ADMIN.');
  }
  if (targetId === Number(adminId) && role !== 'ADMIN') {
    throw createHttpError(400, 'Bạn không thể tự hạ quyền của chính mình.');
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { id: targetId },
      select: { id: true },
    });
    if (!existing) {
      throw createHttpError(404, 'Không tìm thấy tài khoản.');
    }

    return tx.user.update({
      where: { id: targetId },
      data: { role },
      select: ADMIN_USER_SELECT,
    });
  });
}

async function deleteUserAccount(adminId, targetUserIdInput) {
  const targetId = Number(targetUserIdInput);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    throw createHttpError(400, 'ID tài khoản không hợp lệ.');
  }
  if (targetId === Number(adminId)) {
    throw createHttpError(400, 'Bạn không thể tự xóa tài khoản Admin đang đăng nhập.');
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { id: targetId },
      select: { id: true, fullName: true },
    });
    if (!existing) {
      throw createHttpError(404, 'Không tìm thấy tài khoản cần xóa.');
    }

    await tx.user.delete({ where: { id: targetId } });
    return { deletedName: existing.fullName };
  });
}

module.exports = {
  getAdminOverview,
  createUserByAdmin,
  updateUserRole,
  deleteUserAccount,
};
