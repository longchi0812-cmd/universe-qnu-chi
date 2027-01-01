const prisma = require('../prismaClient');

function classifyConductScore(score) {
  if (score >= 90) return 'Xuất sắc';
  if (score >= 80) return 'Tốt';
  if (score >= 65) return 'Khá';
  if (score >= 50) return 'Trung bình';
  if (score >= 35) return 'Yếu';
  return 'Kém';
}

const SAMPLE_CONDUCT_RECORDS = [
  {
    academicYear: '2024-2025',
    semester: 'HK1',
    score: 84,
    classification: classifyConductScore(84),
    achievementNote: 'Tham gia đầy đủ tuần sinh hoạt công dân đầu khóa và CLB Tin học QNU.',
  },
  {
    academicYear: '2024-2025',
    semester: 'HK2',
    score: 88,
    classification: classifyConductScore(88),
    achievementNote: 'Tình nguyện viên Tiếp sức mùa thi, hoàn thành tốt nhiệm vụ lớp.',
  },
  {
    academicYear: '2025-2026',
    semester: 'HK1',
    score: 92,
    classification: classifyConductScore(92),
    achievementNote: 'Đạt danh hiệu Sinh viên 5 Tốt cấp Khoa; tham gia NCKH sinh viên.',
  },
  {
    academicYear: '2025-2026',
    semester: 'HK2',
    score: 95,
    classification: classifyConductScore(95),
    achievementNote: 'Ban tổ chức Ngày hội Công nghệ QNU, chiến sĩ Mùa hè xanh tiêu biểu.',
  },
  {
    academicYear: '2026-2027',
    semester: 'HK1',
    score: 78,
    classification: classifyConductScore(78),
    achievementNote: 'Tham gia hội thảo hướng nghiệp doanh nghiệp CNTT.',
  },
];

async function getConductHistory(userId, { academicYear, semester } = {}) {
  const uid = Number(userId);
  const allRecords = await prisma.conductRecord.findMany({
    where: { userId: uid },
    orderBy: [{ academicYear: 'desc' }, { semester: 'desc' }],
  });

  const availableYears = Array.from(new Set(allRecords.map((r) => r.academicYear)));

  const totalSemesters = allRecords.length;
  const averageScore =
    totalSemesters > 0
      ? Math.round((allRecords.reduce((sum, r) => sum + r.score, 0) / totalSemesters) * 10) / 10
      : 0;
  const highestScore =
    totalSemesters > 0 ? Math.max(...allRecords.map((r) => r.score)) : 0;
  const latestRecord = allRecords[0] || null;

  const yearFilter = typeof academicYear === 'string' ? academicYear.trim() : '';
  const semesterFilter = typeof semester === 'string' ? semester.trim() : '';

  const filteredRecords = allRecords.filter((r) => {
    const matchYear = !yearFilter || yearFilter === 'ALL' || r.academicYear === yearFilter;
    const matchSem = !semesterFilter || semesterFilter === 'ALL' || r.semester === semesterFilter;
    return matchYear && matchSem;
  });

  return {
    summary: {
      averageScore,
      latestScore: latestRecord ? latestRecord.score : 0,
      latestClassification: latestRecord ? latestRecord.classification : 'Chưa có dữ liệu',
      totalSemesters,
      highestScore,
    },
    availableYears,
    records: filteredRecords,
  };
}

async function seedSampleConduct(userId) {
  const uid = Number(userId);

  await prisma.$transaction(async (tx) => {
    const existingCount = await tx.conductRecord.count({ where: { userId: uid } });
    if (existingCount > 0) return;

    await tx.conductRecord.createMany({
      data: SAMPLE_CONDUCT_RECORDS.map((item) => ({
        userId: uid,
        ...item,
      })),
    });
  });

  return getConductHistory(uid);
}

module.exports = {
  getConductHistory,
  seedSampleConduct,
};
