const prisma = require('../prismaClient');

const SAMPLE_GRADE_RECORDS = [
  {
    courseCode: 'IT1010',
    courseName: 'Nhập môn Lập trình',
    credits: 3,
    semester: 'HK1 2024-2025',
    isCurrentTerm: false,
    attendanceScore: 9.5,
    midtermScore: 8.5,
    finalScore: 8.6,
    score10: 8.7,
    score4: 4.0,
    letterGrade: 'A',
    status: 'COMPLETED',
  },
  {
    courseCode: 'IT1020',
    courseName: 'Toán rời rạc',
    credits: 3,
    semester: 'HK1 2024-2025',
    isCurrentTerm: false,
    attendanceScore: 9.0,
    midtermScore: 8.0,
    finalScore: 7.9,
    score10: 8.1,
    score4: 3.5,
    letterGrade: 'B+',
    status: 'COMPLETED',
  },
  {
    courseCode: 'MA1010',
    courseName: 'Giải tích 1',
    credits: 3,
    semester: 'HK1 2024-2025',
    isCurrentTerm: false,
    attendanceScore: 6.0,
    midtermScore: 3.5,
    finalScore: 3.0,
    score10: 3.5,
    score4: 0.0,
    letterGrade: 'F',
    status: 'FAILED',
  },
  {
    courseCode: 'IT2010',
    courseName: 'Cấu trúc dữ liệu & Giải thuật',
    credits: 4,
    semester: 'HK2 2024-2025',
    isCurrentTerm: false,
    attendanceScore: 9.5,
    midtermScore: 8.8,
    finalScore: 8.8,
    score10: 8.9,
    score4: 4.0,
    letterGrade: 'A',
    status: 'COMPLETED',
  },
  {
    courseCode: 'IT2030',
    courseName: 'Cơ sở dữ liệu',
    credits: 3,
    semester: 'HK2 2024-2025',
    isCurrentTerm: false,
    attendanceScore: 8.5,
    midtermScore: 7.5,
    finalScore: 7.8,
    score10: 7.8,
    score4: 3.5,
    letterGrade: 'B+',
    status: 'COMPLETED',
  },
  {
    courseCode: 'IT3010',
    courseName: 'Lập trình hướng đối tượng',
    credits: 3,
    semester: 'HK1 2025-2026',
    isCurrentTerm: false,
    attendanceScore: 10.0,
    midtermScore: 9.0,
    finalScore: 8.9,
    score10: 9.1,
    score4: 4.0,
    letterGrade: 'A+',
    status: 'COMPLETED',
  },
  {
    courseCode: 'IT3040',
    courseName: 'Mạng máy tính',
    credits: 3,
    semester: 'HK1 2025-2026',
    isCurrentTerm: false,
    attendanceScore: 8.0,
    midtermScore: 7.5,
    finalScore: 7.4,
    score10: 7.5,
    score4: 3.0,
    letterGrade: 'B',
    status: 'COMPLETED',
  },
  {
    courseCode: 'IT3080',
    courseName: 'Công nghệ Phần mềm',
    credits: 3,
    semester: 'HK1 2026-2027',
    isCurrentTerm: true,
    attendanceScore: 9.0,
    midtermScore: 8.5,
    finalScore: 8.6,
    score10: 8.6,
    score4: 4.0,
    letterGrade: 'A',
    status: 'COMPLETED',
  },
  {
    courseCode: 'IT3110',
    courseName: 'Phát triển Ứng dụng Web',
    credits: 3,
    semester: 'HK1 2026-2027',
    isCurrentTerm: true,
    attendanceScore: 9.0,
    midtermScore: 8.0,
    finalScore: 8.1,
    score10: 8.2,
    score4: 3.5,
    letterGrade: 'B+',
    status: 'COMPLETED',
  },
  {
    courseCode: 'IT3210',
    courseName: 'Trí tuệ nhân tạo',
    credits: 3,
    semester: 'HK1 2026-2027',
    isCurrentTerm: true,
    attendanceScore: 9.0,
    midtermScore: 7.5,
    finalScore: null,
    score10: null,
    score4: null,
    letterGrade: null,
    status: 'IN_PROGRESS',
  },
];

function classifyAcademicStanding(cpa4) {
  if (cpa4 >= 3.6) return 'Xuất sắc';
  if (cpa4 >= 3.2) return 'Giỏi';
  if (cpa4 >= 2.5) return 'Khá';
  if (cpa4 >= 2.0) return 'Trung bình';
  return 'Yếu';
}

function roundTwo(value) {
  return Math.round(value * 100) / 100;
}

function isConditionalCourse(courseName) {
  return typeof courseName === 'string' && courseName.trim().endsWith('*');
}

function calculateGradeSummary(records) {
  let weighted4 = 0;
  let weighted10 = 0;
  let gradedCredits = 0;
  let earnedCredits = 0;

  for (const r of records) {
    const isConditional = isConditionalCourse(r.courseName);
    const isFailed = r.letterGrade === 'F' || r.status === 'FAILED';
    const hasFinalScore = r.score10 !== null && r.score4 !== null;

    if (!isConditional && hasFinalScore) {
      weighted4 += r.score4 * r.credits;
      weighted10 += r.score10 * r.credits;
      gradedCredits += r.credits;
    }

    if (!isConditional && r.status === 'COMPLETED' && !isFailed) {
      earnedCredits += r.credits;
    }
  }

  const cpa4 = gradedCredits > 0 ? roundTwo(weighted4 / gradedCredits) : 0;
  const gpa10 = gradedCredits > 0 ? roundTwo(weighted10 / gradedCredits) : 0;

  return {
    cpa4,
    gpa10,
    earnedCredits,
    gradedCredits,
    classification: gradedCredits > 0 ? classifyAcademicStanding(cpa4) : 'Chưa xếp loại',
  };
}

async function getGradesReport(userId, semesterFilter) {
  const uid = Number(userId);
  const records = await prisma.academicRecord.findMany({
    where: { userId: uid },
    orderBy: [{ semester: 'asc' }, { courseCode: 'asc' }],
  });

  const overall = calculateGradeSummary(records);

  const failedCourses = records
    .filter((r) => r.letterGrade === 'F' || r.status === 'FAILED')
    .map((r) => ({
      id: r.id,
      courseCode: r.courseCode,
      courseName: r.courseName,
      credits: r.credits,
      semester: r.semester,
      score10: r.score10,
      letterGrade: r.letterGrade || 'F',
    }));

  const semesterGroupMap = new Map();
  for (const r of records) {
    if (!semesterGroupMap.has(r.semester)) {
      semesterGroupMap.set(r.semester, []);
    }
    semesterGroupMap.get(r.semester).push(r);
  }

  const availableSemesters = Array.from(semesterGroupMap.keys());
  const normalizedFilter = typeof semesterFilter === 'string' ? semesterFilter.trim() : '';

  const semesters = Array.from(semesterGroupMap.entries())
    .filter(([semName]) => !normalizedFilter || normalizedFilter === 'ALL' || semName === normalizedFilter)
    .map(([semesterName, items]) => {
      const semStats = calculateGradeSummary(items);
      return {
        semester: semesterName,
        gpa4: semStats.cpa4,
        gpa10: semStats.gpa10,
        earnedCredits: semStats.earnedCredits,
        courses: items.map((c) => ({
          id: c.id,
          courseCode: c.courseCode,
          courseName: c.courseName,
          credits: c.credits,
          semester: c.semester,
          attendanceScore: c.attendanceScore,
          midtermScore: c.midtermScore,
          finalScore: c.finalScore,
          score10: c.score10,
          score4: c.score4,
          letterGrade: c.letterGrade,
          status: c.status,
          isConditional: isConditionalCourse(c.courseName),
        })),
      };
    });

  return {
    summary: {
      ...overall,
      failedCount: failedCourses.length,
    },
    failedCourses,
    semesters,
    availableSemesters,
  };
}

async function seedSampleGrades(userId) {
  const uid = Number(userId);

  await prisma.$transaction(async (tx) => {
    const existing = await tx.academicRecord.findMany({
      where: { userId: uid },
      select: { id: true, courseCode: true },
    });

    const existingByCode = new Map(existing.map((r) => [r.courseCode.toUpperCase(), r.id]));

    for (const sample of SAMPLE_GRADE_RECORDS) {
      const existingId = existingByCode.get(sample.courseCode.toUpperCase());
      if (existingId) {
        await tx.academicRecord.update({
          where: { id: existingId },
          data: {
            attendanceScore: sample.attendanceScore,
            midtermScore: sample.midtermScore,
            finalScore: sample.finalScore,
            score10: sample.score10,
            score4: sample.score4,
            letterGrade: sample.letterGrade,
            status: sample.status,
          },
        });
      } else {
        await tx.academicRecord.create({
          data: {
            userId: uid,
            ...sample,
          },
        });
      }
    }
  });

  return getGradesReport(uid);
}

module.exports = {
  getGradesReport,
  seedSampleGrades,
};
