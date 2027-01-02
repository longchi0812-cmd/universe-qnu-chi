const prisma = require('../prismaClient');

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/**
 * Tính điểm hệ 10 (10% CC + 30% GK + 60% CK), quy đổi hệ 4, điểm chữ và Đạt/Không đạt.
 */
function calculateGradeMetrics(attendanceScore, midtermScore, finalScore) {
  const score10 = Number(
    (attendanceScore * 0.1 + midtermScore * 0.3 + finalScore * 0.6).toFixed(1)
  );

  let score4 = 0.0;
  let letterGrade = 'F';

  if (score10 >= 8.5) {
    score4 = 4.0;
    letterGrade = 'A';
  } else if (score10 >= 8.0) {
    score4 = 3.5;
    letterGrade = 'B+';
  } else if (score10 >= 7.0) {
    score4 = 3.0;
    letterGrade = 'B';
  } else if (score10 >= 6.5) {
    score4 = 2.5;
    letterGrade = 'C+';
  } else if (score10 >= 5.5) {
    score4 = 2.0;
    letterGrade = 'C';
  } else if (score10 >= 5.0) {
    score4 = 1.5;
    letterGrade = 'D+';
  } else if (score10 >= 4.0) {
    score4 = 1.0;
    letterGrade = 'D';
  }

  const passed = score10 >= 4.0;
  const status = passed ? 'COMPLETED' : 'FAILED';

  return { score10, score4, letterGrade, status, passed };
}

function isValidScore(val) {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 && num <= 10;
}

async function getAdminGradeRecords() {
  const records = await prisma.academicRecord.findMany({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 50,
    include: {
      user: {
        select: { id: true, studentId: true, fullName: true },
      },
    },
  });
  return { records };
}

/**
 * Import danh sách điểm CC, GK, CK hàng loạt trong một transaction.
 */
async function importGradesBatch(rowsInput) {
  const rows = Array.isArray(rowsInput) ? rowsInput : [];
  if (rows.length === 0) {
    throw createHttpError(400, 'Danh sách điểm import không được để trống.');
  }
  if (rows.length > 200) {
    throw createHttpError(400, 'Mỗi lần import tối đa 200 dòng điểm.');
  }

  const studentIds = [
    ...new Set(
      rows
        .map((r) => (typeof r.studentId === 'string' ? r.studentId.trim() : ''))
        .filter(Boolean)
    ),
  ];

  const users = await prisma.user.findMany({
    where: { studentId: { in: studentIds } },
    select: { id: true, studentId: true, fullName: true },
  });
  const userByStudentId = new Map(users.map((u) => [u.studentId, u]));

  const prepared = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i] || {};
    const lineNo = i + 1;

    const studentId =
      typeof row.studentId === 'string' ? row.studentId.trim() : '';
    const courseCode =
      typeof row.courseCode === 'string' ? row.courseCode.trim().toUpperCase() : '';
    const courseName =
      typeof row.courseName === 'string' ? row.courseName.trim() : '';
    const semester =
      typeof row.semester === 'string' ? row.semester.trim() : '';
    const credits = Number(row.credits);

    if (!studentId || !courseCode || !courseName || !semester) {
      throw createHttpError(
        400,
        `Dòng ${lineNo}: Thiếu MSSV, mã học phần, tên học phần hoặc học kỳ.`
      );
    }

    const targetUser = userByStudentId.get(studentId);
    if (!targetUser) {
      throw createHttpError(
        400,
        `Dòng ${lineNo}: Không tìm thấy sinh viên có MSSV "${studentId}".`
      );
    }

    if (!Number.isInteger(credits) || credits < 1 || credits > 10) {
      throw createHttpError(
        400,
        `Dòng ${lineNo}: Số tín chỉ phải là số nguyên từ 1 đến 10.`
      );
    }

    if (
      !isValidScore(row.attendanceScore) ||
      !isValidScore(row.midtermScore) ||
      !isValidScore(row.finalScore)
    ) {
      throw createHttpError(
        400,
        `Dòng ${lineNo}: Điểm CC, GK, CK phải nằm trong khoảng 0.0 đến 10.0.`
      );
    }

    const attendanceScore = Number(Number(row.attendanceScore).toFixed(1));
    const midtermScore = Number(Number(row.midtermScore).toFixed(1));
    const finalScore = Number(Number(row.finalScore).toFixed(1));
    const metrics = calculateGradeMetrics(
      attendanceScore,
      midtermScore,
      finalScore
    );

    prepared.push({
      userId: targetUser.id,
      studentId,
      fullName: targetUser.fullName,
      courseCode,
      courseName,
      credits,
      semester,
      isCurrentTerm: Boolean(row.isCurrentTerm),
      attendanceScore,
      midtermScore,
      finalScore,
      score10: metrics.score10,
      score4: metrics.score4,
      letterGrade: metrics.letterGrade,
      status: metrics.status,
    });
  }

  const savedRecords = await prisma.$transaction(async (tx) => {
    const out = [];
    for (const item of prepared) {
      const existing = await tx.academicRecord.findFirst({
        where: {
          userId: item.userId,
          courseCode: item.courseCode,
          semester: item.semester,
        },
        select: { id: true },
      });

      const dataPayload = {
        courseName: item.courseName,
        credits: item.credits,
        isCurrentTerm: item.isCurrentTerm,
        attendanceScore: item.attendanceScore,
        midtermScore: item.midtermScore,
        finalScore: item.finalScore,
        score10: item.score10,
        score4: item.score4,
        letterGrade: item.letterGrade,
        status: item.status,
      };

      const record = existing
        ? await tx.academicRecord.update({
            where: { id: existing.id },
            data: dataPayload,
          })
        : await tx.academicRecord.create({
            data: {
              userId: item.userId,
              courseCode: item.courseCode,
              semester: item.semester,
              ...dataPayload,
            },
          });

      out.push({
        ...record,
        studentId: item.studentId,
        fullName: item.fullName,
      });
    }
    return out;
  });

  return {
    importedCount: savedRecords.length,
    results: savedRecords,
  };
}

module.exports = {
  calculateGradeMetrics,
  getAdminGradeRecords,
  importGradesBatch,
};
