const prisma = require('../prismaClient');

const KNOWLEDGE_BLOCKS = [
  { key: 'GENERAL', label: 'Kiến thức đại cương' },
  { key: 'FOUNDATION', label: 'Cơ sở ngành' },
  { key: 'MAJOR', label: 'Chuyên ngành' },
  { key: 'GRADUATION', label: 'Thực tập & Tốt nghiệp' },
];

const DEFAULT_MAJOR = 'Công nghệ thông tin';

const CURRICULUM_TEMPLATES = {
  'Công nghệ thông tin': [
    // HK 1
    { semester: 1, courseCode: 'ML1010', courseName: 'Triết học Mác - Lênin', credits: 3, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: null },
    { semester: 1, courseCode: 'MA1010', courseName: 'Giải tích 1', credits: 3, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: null },
    { semester: 1, courseCode: 'EN1010', courseName: 'Tiếng Anh học thuật 1', credits: 3, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: null },
    { semester: 1, courseCode: 'IT1010', courseName: 'Nhập môn Lập trình', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: null },
    { semester: 1, courseCode: 'IT1020', courseName: 'Toán rời rạc', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: null },

    // HK 2
    { semester: 2, courseCode: 'ML1020', courseName: 'Kinh tế chính trị Mác - Lênin', credits: 2, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: 'ML1010' },
    { semester: 2, courseCode: 'MA1020', courseName: 'Đại số tuyến tính', credits: 3, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: null },
    { semester: 2, courseCode: 'EN1020', courseName: 'Tiếng Anh học thuật 2', credits: 3, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: 'EN1010' },
    { semester: 2, courseCode: 'IT2010', courseName: 'Cấu trúc dữ liệu & Giải thuật', credits: 4, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: 'IT1010' },
    { semester: 2, courseCode: 'IT2030', courseName: 'Cơ sở dữ liệu', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: 'IT1020' },

    // HK 3
    { semester: 3, courseCode: 'ML2010', courseName: 'Chủ nghĩa xã hội khoa học', credits: 2, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: null },
    { semester: 3, courseCode: 'MA2010', courseName: 'Xác suất thống kê', credits: 3, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: 'MA1010' },
    { semester: 3, courseCode: 'IT3010', courseName: 'Lập trình hướng đối tượng', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: 'IT1010' },
    { semester: 3, courseCode: 'IT3040', courseName: 'Mạng máy tính', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: null },
    { semester: 3, courseCode: 'IT2050', courseName: 'Kiến trúc máy tính & Hệ điều hành', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: null },

    // HK 4
    { semester: 4, courseCode: 'ML2020', courseName: 'Tư tưởng Hồ Chí Minh', credits: 2, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: null },
    { semester: 4, courseCode: 'IT3080', courseName: 'Công nghệ Phần mềm', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'MAJOR', prerequisite: 'IT3010' },
    { semester: 4, courseCode: 'IT3110', courseName: 'Phát triển Ứng dụng Web', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'MAJOR', prerequisite: 'IT2030' },
    { semester: 4, courseCode: 'IT3120', courseName: 'Phân tích & Thiết kế Hệ thống', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: 'IT2030' },
    { semester: 4, courseCode: 'IT3150', courseName: 'Kỹ năng mềm & Giao tiếp nghề nghiệp', credits: 2, courseType: 'ELECTIVE', knowledgeBlock: 'GENERAL', prerequisite: null },

    // HK 5
    { semester: 5, courseCode: 'ML2030', courseName: 'Lịch sử Đảng Cộng sản Việt Nam', credits: 2, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: null },
    { semester: 5, courseCode: 'IT3210', courseName: 'Trí tuệ nhân tạo', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'MAJOR', prerequisite: 'IT2010' },
    { semester: 5, courseCode: 'IT3250', courseName: 'An toàn thông tin', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'MAJOR', prerequisite: 'IT3040' },
    { semester: 5, courseCode: 'IT3280', courseName: 'Phát triển Ứng dụng Di động', credits: 3, courseType: 'ELECTIVE', knowledgeBlock: 'MAJOR', prerequisite: 'IT3010' },
    { semester: 5, courseCode: 'IT3290', courseName: 'Điện toán đám mây', credits: 3, courseType: 'ELECTIVE', knowledgeBlock: 'MAJOR', prerequisite: 'IT3040' },

    // HK 6
    { semester: 6, courseCode: 'IT4010', courseName: 'Học máy (Machine Learning)', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'MAJOR', prerequisite: 'IT3210' },
    { semester: 6, courseCode: 'IT4020', courseName: 'Kiểm thử & Đảm bảo chất lượng phần mềm', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'MAJOR', prerequisite: 'IT3080' },
    { semester: 6, courseCode: 'IT4040', courseName: 'Phân tích dữ liệu lớn', credits: 3, courseType: 'ELECTIVE', knowledgeBlock: 'MAJOR', prerequisite: 'IT2030' },
    { semester: 6, courseCode: 'IT4060', courseName: 'Thiết kế trải nghiệm người dùng (UI/UX)', credits: 3, courseType: 'ELECTIVE', knowledgeBlock: 'MAJOR', prerequisite: 'IT3110' },

    // HK 7
    { semester: 7, courseCode: 'IT4110', courseName: 'Chuyên đề Công nghệ mới', credits: 3, courseType: 'ELECTIVE', knowledgeBlock: 'MAJOR', prerequisite: 'IT3080' },
    { semester: 7, courseCode: 'IT4120', courseName: 'Quản trị dự án CNTT', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'MAJOR', prerequisite: 'IT3080' },
    { semester: 7, courseCode: 'IT4150', courseName: 'Thực tập doanh nghiệp', credits: 4, courseType: 'REQUIRED', knowledgeBlock: 'GRADUATION', prerequisite: null },

    // HK 8
    { semester: 8, courseCode: 'IT4990', courseName: 'Khóa luận tốt nghiệp', credits: 10, courseType: 'REQUIRED', knowledgeBlock: 'GRADUATION', prerequisite: 'IT4150' },
    { semester: 8, courseCode: 'IT4980', courseName: 'Chuyên đề Tốt nghiệp thay thế', credits: 6, courseType: 'ELECTIVE', knowledgeBlock: 'GRADUATION', prerequisite: 'IT4150' },
  ],
  'Kỹ thuật phần mềm': [
    { semester: 1, courseCode: 'ML1010', courseName: 'Triết học Mác - Lênin', credits: 3, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: null },
    { semester: 1, courseCode: 'SE1010', courseName: 'Nhập môn Kỹ thuật phần mềm', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: null },
    { semester: 1, courseCode: 'IT1010', courseName: 'Nhập môn Lập trình', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: null },
    { semester: 2, courseCode: 'IT2010', courseName: 'Cấu trúc dữ liệu & Giải thuật', credits: 4, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: 'IT1010' },
    { semester: 2, courseCode: 'EN1020', courseName: 'Tiếng Anh chuyên ngành CNTT', credits: 3, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: null },
    { semester: 3, courseCode: 'SE2020', courseName: 'Đặc tả yêu cầu phần mềm', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: 'SE1010' },
    { semester: 3, courseCode: 'IT2030', courseName: 'Cơ sở dữ liệu', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: null },
    { semester: 4, courseCode: 'SE3010', courseName: 'Kiến trúc & Thiết kế phần mềm', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'MAJOR', prerequisite: 'SE2020' },
    { semester: 4, courseCode: 'IT3110', courseName: 'Phát triển Ứng dụng Web', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'MAJOR', prerequisite: 'IT2030' },
    { semester: 5, courseCode: 'SE3050', courseName: 'Kiểm thử phần mềm tự động', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'MAJOR', prerequisite: 'SE3010' },
    { semester: 5, courseCode: 'SE3080', courseName: 'Phát triển phần mềm Agile/Scrum', credits: 3, courseType: 'ELECTIVE', knowledgeBlock: 'MAJOR', prerequisite: null },
    { semester: 6, courseCode: 'SE4010', courseName: 'DevOps & Triển khai hệ thống', credits: 3, courseType: 'ELECTIVE', knowledgeBlock: 'MAJOR', prerequisite: 'SE3010' },
    { semester: 7, courseCode: 'SE4150', courseName: 'Thực tập dự án phần mềm', credits: 4, courseType: 'REQUIRED', knowledgeBlock: 'GRADUATION', prerequisite: 'SE3050' },
    { semester: 8, courseCode: 'SE4990', courseName: 'Đồ án tốt nghiệp Kỹ thuật phần mềm', credits: 10, courseType: 'REQUIRED', knowledgeBlock: 'GRADUATION', prerequisite: 'SE4150' },
  ],
  'Quản trị kinh doanh': [
    { semester: 1, courseCode: 'ML1010', courseName: 'Triết học Mác - Lênin', credits: 3, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: null },
    { semester: 1, courseCode: 'BA1010', courseName: 'Kinh tế học vi mô', credits: 3, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: null },
    { semester: 2, courseCode: 'BA1020', courseName: 'Kinh tế học vĩ mô', credits: 3, courseType: 'GENERAL', knowledgeBlock: 'GENERAL', prerequisite: 'BA1010' },
    { semester: 2, courseCode: 'BA2010', courseName: 'Quản trị học đại cương', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: null },
    { semester: 3, courseCode: 'BA2030', courseName: 'Nguyên lý kế toán', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'FOUNDATION', prerequisite: null },
    { semester: 4, courseCode: 'BA3010', courseName: 'Quản trị Marketing', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'MAJOR', prerequisite: 'BA2010' },
    { semester: 5, courseCode: 'BA3040', courseName: 'Quản trị nguồn nhân lực', credits: 3, courseType: 'REQUIRED', knowledgeBlock: 'MAJOR', prerequisite: 'BA2010' },
    { semester: 6, courseCode: 'BA4010', courseName: 'Thương mại điện tử', credits: 3, courseType: 'ELECTIVE', knowledgeBlock: 'MAJOR', prerequisite: 'BA3010' },
    { semester: 7, courseCode: 'BA4150', courseName: 'Thực tập quản trị doanh nghiệp', credits: 4, courseType: 'REQUIRED', knowledgeBlock: 'GRADUATION', prerequisite: null },
    { semester: 8, courseCode: 'BA4990', courseName: 'Khóa luận tốt nghiệp Quản trị kinh doanh', credits: 10, courseType: 'REQUIRED', knowledgeBlock: 'GRADUATION', prerequisite: 'BA4150' },
  ],
};

function getTemplateForMajor(majorName) {
  if (CURRICULUM_TEMPLATES[majorName]) {
    return CURRICULUM_TEMPLATES[majorName];
  }
  return CURRICULUM_TEMPLATES[DEFAULT_MAJOR];
}

async function ensureCurriculumForMajor(majorName) {
  const existingCount = await prisma.curriculumCourse.count({
    where: { major: majorName },
  });

  if (existingCount > 0) return;

  const template = getTemplateForMajor(majorName);
  await prisma.$transaction(async (tx) => {
    const countInTx = await tx.curriculumCourse.count({
      where: { major: majorName },
    });
    if (countInTx > 0) return;

    await tx.curriculumCourse.createMany({
      data: template.map((item) => ({
        major: majorName,
        ...item,
      })),
    });
  });
}

async function getCurriculumProgress(userId, requestedMajor) {
  const user = await prisma.user.findUnique({
    where: { id: Number(userId) },
    select: { id: true, major: true },
  });

  const targetMajor =
    (typeof requestedMajor === 'string' && requestedMajor.trim()) ||
    (user?.major && user.major.trim()) ||
    DEFAULT_MAJOR;

  await ensureCurriculumForMajor(targetMajor);

  const [courses, academicRecords] = await Promise.all([
    prisma.curriculumCourse.findMany({
      where: { major: targetMajor },
      orderBy: [{ semester: 'asc' }, { courseCode: 'asc' }],
    }),
    prisma.academicRecord.findMany({
      where: { userId: Number(userId) },
      select: {
        courseCode: true,
        status: true,
        letterGrade: true,
        score10: true,
      },
    }),
  ]);

  const recordMap = new Map();
  for (const rec of academicRecords) {
    recordMap.set(rec.courseCode.toUpperCase(), rec);
  }

  let totalRequiredCredits = 0;
  let totalEarnedCredits = 0;

  const blockStats = new Map(
    KNOWLEDGE_BLOCKS.map((b) => [
      b.key,
      {
        key: b.key,
        label: b.label,
        totalCredits: 0,
        earnedCredits: 0,
        inProgressCredits: 0,
        totalCourses: 0,
        completedCourses: 0,
        percent: 0,
      },
    ])
  );

  const semesterMap = new Map();
  for (let s = 1; s <= 8; s += 1) {
    semesterMap.set(s, {
      semester: s,
      label: `Học kỳ ${s}`,
      totalCredits: 0,
      earnedCredits: 0,
      courses: [],
    });
  }

  for (const course of courses) {
    const matched = recordMap.get(course.courseCode.toUpperCase());
    const studentStatus = matched?.status || 'NOT_STARTED';
    const isCompleted = studentStatus === 'COMPLETED';
    const isInProgress = studentStatus === 'IN_PROGRESS';

    totalRequiredCredits += course.credits;
    if (isCompleted) totalEarnedCredits += course.credits;

    const block = blockStats.get(course.knowledgeBlock);
    if (block) {
      block.totalCredits += course.credits;
      block.totalCourses += 1;
      if (isCompleted) {
        block.earnedCredits += course.credits;
        block.completedCourses += 1;
      } else if (isInProgress) {
        block.inProgressCredits += course.credits;
      }
    }

    const sem = semesterMap.get(course.semester);
    if (sem) {
      sem.totalCredits += course.credits;
      if (isCompleted) sem.earnedCredits += course.credits;
      sem.courses.push({
        id: course.id,
        courseCode: course.courseCode,
        courseName: course.courseName,
        credits: course.credits,
        semester: course.semester,
        courseType: course.courseType,
        knowledgeBlock: course.knowledgeBlock,
        prerequisite: course.prerequisite,
        studentStatus,
        letterGrade: matched?.letterGrade ?? null,
        score10: matched?.score10 ?? null,
      });
    }
  }

  const knowledgeBlocks = Array.from(blockStats.values()).map((b) => ({
    ...b,
    percent: b.totalCredits > 0 ? Math.round((b.earnedCredits / b.totalCredits) * 100) : 0,
  }));

  const availableMajors = Array.from(
    new Set([targetMajor, ...Object.keys(CURRICULUM_TEMPLATES)])
  );

  return {
    major: targetMajor,
    availableMajors,
    totalRequiredCredits,
    totalEarnedCredits,
    overallPercent:
      totalRequiredCredits > 0
        ? Math.round((totalEarnedCredits / totalRequiredCredits) * 100)
        : 0,
    knowledgeBlocks,
    semesters: Array.from(semesterMap.values()),
  };
}

module.exports = {
  getCurriculumProgress,
};
