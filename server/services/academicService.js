const prisma = require('../prismaClient');

const DEFAULT_REQUIRED_CREDITS = 130;

const SAMPLE_QNU_RECORDS = [
  {
    courseCode: 'IT1010',
    courseName: 'Nhập môn Lập trình',
    credits: 3,
    semester: 'HK1 2024-2025',
    isCurrentTerm: false,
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
    score10: 8.1,
    score4: 3.5,
    letterGrade: 'B+',
    status: 'COMPLETED',
  },
  {
    courseCode: 'IT2010',
    courseName: 'Cấu trúc dữ liệu & Giải thuật',
    credits: 4,
    semester: 'HK2 2024-2025',
    isCurrentTerm: false,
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
    score10: null,
    score4: null,
    letterGrade: null,
    status: 'IN_PROGRESS',
  },
  {
    courseCode: 'IT3250',
    courseName: 'An toàn thông tin',
    credits: 3,
    semester: 'HK1 2026-2027',
    isCurrentTerm: true,
    score10: null,
    score4: null,
    letterGrade: null,
    status: 'IN_PROGRESS',
  },
];

const SAMPLE_ANNOUNCEMENTS = [
  {
    title: 'Kế hoạch đăng ký học phần HK2 năm học 2026-2027',
    summary:
      'Phòng Đào tạo Đại học thông báo mở cổng đăng ký tín chỉ trực tuyến từ 08:00 ngày 05/01/2027 cho sinh viên các khóa.',
    category: 'Đăng ký học phần',
  },
  {
    title: 'Lịch thi kết thúc học phần HK1 (đợt 1)',
    summary:
      'Sinh viên kiểm tra phòng thi và số báo danh trên cổng thông tin trước ngày thi ít nhất 03 ngày.',
    category: 'Khảo thí',
  },
  {
    title: 'Xét học bổng khuyến khích học tập QNU',
    summary:
      'Sinh viên có CPA từ 3.2/4.0 và điểm rèn luyện từ Tốt trở lên được tự động đưa vào danh sách xét duyệt.',
    category: 'Học bổng',
  },
  {
    title: 'Thông báo nộp học phí học kỳ chính thức',
    summary:
      'Hạn cuối hoàn thành nghĩa vụ học phí qua ngân hàng liên kết trước 17:00 ngày 20/01/2027.',
    category: 'Tài chính',
  },
];

function computeWeightedGpa(records) {
  let weightedSum = 0;
  let totalCredits = 0;

  for (const r of records) {
    if (typeof r.score4 === 'number' && r.credits > 0) {
      weightedSum += r.score4 * r.credits;
      totalCredits += r.credits;
    }
  }

  if (totalCredits === 0) return 0;
  return Number((weightedSum / totalCredits).toFixed(2));
}

async function getAcademicDashboard(userId) {
  const id = Number(userId);
  const [user, records, announcements] = await Promise.all([
    prisma.user.findUnique({
      where: { id },
      select: { id: true, fullName: true, requiredCredits: true },
    }),
    prisma.academicRecord.findMany({
      where: { userId: id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    }),
    prisma.academicAnnouncement.findMany({
      orderBy: { publishedAt: 'desc' },
      take: 6,
    }),
  ]);

  const requiredCredits = user?.requiredCredits || DEFAULT_REQUIRED_CREDITS;
  const completedWithGrade = records.filter(
    (r) => r.status === 'COMPLETED' && typeof r.score4 === 'number'
  );
  const earnedCredits = completedWithGrade.reduce((sum, r) => sum + r.credits, 0);
  const currentTermRecords = records.filter((r) => r.isCurrentTerm);
  const currentTermGraded = currentTermRecords.filter(
    (r) => typeof r.score4 === 'number'
  );

  const cpa = computeWeightedGpa(completedWithGrade);
  const gpa = computeWeightedGpa(currentTermGraded);
  const progressPercent = Math.min(
    100,
    Math.round((earnedCredits / requiredCredits) * 100)
  );
  const recentGrades = completedWithGrade.slice(0, 5);

  return {
    hasData: records.length > 0,
    gpa,
    cpa,
    earnedCredits,
    requiredCredits,
    progressPercent,
    currentCoursesCount: currentTermRecords.length,
    recentGrades,
    announcements,
  };
}

/**
 * Nạp dữ liệu học vụ mẫu QNU cho sinh viên hiện tại trong một transaction.
 */
async function seedQnuAcademicData(userId) {
  const id = Number(userId);

  await prisma.$transaction(async (tx) => {
    await tx.academicRecord.deleteMany({ where: { userId: id } });
    await tx.academicRecord.createMany({
      data: SAMPLE_QNU_RECORDS.map((item) => ({
        ...item,
        userId: id,
      })),
    });

    const annCount = await tx.academicAnnouncement.count();
    if (annCount === 0) {
      await tx.academicAnnouncement.createMany({
        data: SAMPLE_ANNOUNCEMENTS,
      });
    }
  });

  return getAcademicDashboard(id);
}

module.exports = {
  getAcademicDashboard,
  seedQnuAcademicData,
};
