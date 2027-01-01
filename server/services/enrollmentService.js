const prisma = require('../prismaClient');

const SAMPLE_COURSE_CLASSES = [
  {
    classCode: 'IT4010-01',
    courseCode: 'IT4010',
    courseName: 'Học máy (Machine Learning)',
    credits: 3,
    lecturer: 'TS. Lê Văn Tùng',
    room: 'A2.205',
    dayOfWeek: 2,
    startPeriod: 7,
    periodCount: 3,
    maxSeats: 50,
    enrolledCount: 38,
    color: 'purple',
  },
  {
    classCode: 'IT4020-01',
    courseCode: 'IT4020',
    courseName: 'Kiểm thử & Đảm bảo chất lượng phần mềm',
    credits: 3,
    lecturer: 'ThS. Trần Thị Lan',
    room: 'B1.302',
    dayOfWeek: 3,
    startPeriod: 1,
    periodCount: 3,
    maxSeats: 45,
    enrolledCount: 41,
    color: 'emerald',
  },
  {
    classCode: 'IT4040-01',
    courseCode: 'IT4040',
    courseName: 'Phân tích dữ liệu lớn',
    credits: 3,
    lecturer: 'TS. Nguyễn Minh Hoàng',
    room: 'PM.01',
    dayOfWeek: 4,
    startPeriod: 1,
    periodCount: 3,
    maxSeats: 40,
    enrolledCount: 40,
    color: 'amber',
  },
  {
    classCode: 'IT4060-01',
    courseCode: 'IT4060',
    courseName: 'Thiết kế trải nghiệm người dùng (UI/UX)',
    credits: 3,
    lecturer: 'ThS. Võ Hải Nam',
    room: 'C2.104',
    dayOfWeek: 5,
    startPeriod: 7,
    periodCount: 3,
    maxSeats: 50,
    enrolledCount: 22,
    color: 'cyan',
  },
  {
    classCode: 'IT4120-01',
    courseCode: 'IT4120',
    courseName: 'Quản trị dự án CNTT',
    credits: 3,
    lecturer: 'ThS. Phạm Quốc Bảo',
    room: 'A3.201',
    dayOfWeek: 6,
    startPeriod: 1,
    periodCount: 3,
    maxSeats: 55,
    enrolledCount: 30,
    color: 'blue',
  },
  {
    classCode: 'IT4010-02',
    courseCode: 'IT4010',
    courseName: 'Học máy (Machine Learning) - Nhóm 2',
    credits: 3,
    lecturer: 'TS. Lê Văn Tùng',
    room: 'A2.206',
    dayOfWeek: 7,
    startPeriod: 1,
    periodCount: 3,
    maxSeats: 50,
    enrolledCount: 15,
    color: 'rose',
  },
];

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function ensureSampleClasses() {
  const count = await prisma.courseClass.count();
  if (count > 0) return;

  await prisma.$transaction(async (tx) => {
    const countInTx = await tx.courseClass.count();
    if (countInTx > 0) return;

    await tx.courseClass.createMany({
      data: SAMPLE_COURSE_CLASSES,
    });
  });
}

async function listOpenClasses(userId, searchQuery) {
  const uid = Number(userId);
  await ensureSampleClasses();

  const [classes, userEnrollments] = await Promise.all([
    prisma.courseClass.findMany({
      orderBy: [{ courseCode: 'asc' }, { classCode: 'asc' }],
    }),
    prisma.courseEnrollment.findMany({
      where: { userId: uid },
      include: { courseClass: true },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const enrolledClassIds = new Set(userEnrollments.map((e) => e.classId));
  const enrolledCourseCodes = new Set(
    userEnrollments.map((e) => e.courseClass.courseCode)
  );

  const keyword = typeof searchQuery === 'string' ? searchQuery.trim().toLowerCase() : '';

  const filteredClasses = classes
    .filter((c) => {
      if (!keyword) return true;
      return (
        c.classCode.toLowerCase().includes(keyword) ||
        c.courseCode.toLowerCase().includes(keyword) ||
        c.courseName.toLowerCase().includes(keyword) ||
        c.lecturer.toLowerCase().includes(keyword)
      );
    })
    .map((c) => ({
      ...c,
      isRegistered: enrolledClassIds.has(c.id),
      isSameCourseRegistered:
        !enrolledClassIds.has(c.id) && enrolledCourseCodes.has(c.courseCode),
    }));

  const myEnrollments = userEnrollments.map((e) => ({
    enrollmentId: e.id,
    enrolledAt: e.createdAt,
    ...e.courseClass,
  }));

  const totalRegisteredCredits = myEnrollments.reduce(
    (sum, item) => sum + item.credits,
    0
  );

  return {
    classes: filteredClasses,
    myEnrollments,
    totalRegisteredCredits,
  };
}

async function registerForClass(userId, classIdInput) {
  const uid = Number(userId);
  const classId = Number(classIdInput);

  if (!Number.isInteger(classId) || classId <= 0) {
    throw createHttpError(400, 'Mã lớp học phần không hợp lệ.');
  }

  return prisma.$transaction(async (tx) => {
    const courseClass = await tx.courseClass.findUnique({
      where: { id: classId },
    });

    if (!courseClass) {
      throw createHttpError(404, 'Không tìm thấy lớp học phần.');
    }

    const existingEnrollments = await tx.courseEnrollment.findMany({
      where: { userId: uid },
      include: { courseClass: true },
    });

    const alreadyThisClass = existingEnrollments.some((e) => e.classId === classId);
    if (alreadyThisClass) {
      throw createHttpError(409, `Bạn đã đăng ký lớp ${courseClass.classCode} rồi.`);
    }

    const duplicateCourse = existingEnrollments.find(
      (e) => e.courseClass.courseCode === courseClass.courseCode
    );
    if (duplicateCourse) {
      throw createHttpError(
        409,
        `Bạn đã đăng ký học phần ${courseClass.courseCode} ở lớp ${duplicateCourse.courseClass.classCode}.`
      );
    }

    if (courseClass.enrolledCount >= courseClass.maxSeats) {
      throw createHttpError(
        409,
        `Lớp ${courseClass.classCode} đã đủ sĩ số (${courseClass.enrolledCount}/${courseClass.maxSeats}).`
      );
    }

    const newStart = courseClass.startPeriod;
    const newEnd = courseClass.startPeriod + courseClass.periodCount - 1;

    const sameDaySchedules = await tx.scheduleItem.findMany({
      where: { userId: uid, dayOfWeek: courseClass.dayOfWeek },
    });

    const conflict = sameDaySchedules.find((item) => {
      const itemEnd = item.startPeriod + item.periodCount - 1;
      return newStart <= itemEnd && newEnd >= item.startPeriod;
    });

    if (conflict) {
      const conflictEnd = conflict.startPeriod + conflict.periodCount - 1;
      throw createHttpError(
        409,
        `Trùng thời khóa biểu với môn ${conflict.courseCode} (${conflict.courseName}) từ tiết ${conflict.startPeriod} đến tiết ${conflictEnd}.`
      );
    }

    const updated = await tx.courseClass.updateMany({
      where: {
        id: classId,
        enrolledCount: { lt: courseClass.maxSeats },
      },
      data: {
        enrolledCount: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      throw createHttpError(409, `Lớp ${courseClass.classCode} vừa hết chỗ.`);
    }

    await tx.courseEnrollment.create({
      data: {
        userId: uid,
        classId,
      },
    });

    await tx.scheduleItem.create({
      data: {
        userId: uid,
        courseCode: courseClass.courseCode,
        courseName: courseClass.courseName,
        room: courseClass.room,
        lecturer: courseClass.lecturer,
        dayOfWeek: courseClass.dayOfWeek,
        startPeriod: courseClass.startPeriod,
        periodCount: courseClass.periodCount,
        color: courseClass.color,
      },
    });

    return courseClass;
  });
}

async function dropClassEnrollment(userId, classIdInput) {
  const uid = Number(userId);
  const classId = Number(classIdInput);

  if (!Number.isInteger(classId) || classId <= 0) {
    throw createHttpError(400, 'Mã lớp học phần không hợp lệ.');
  }

  return prisma.$transaction(async (tx) => {
    const enrollment = await tx.courseEnrollment.findUnique({
      where: {
        userId_classId: {
          userId: uid,
          classId,
        },
      },
      include: { courseClass: true },
    });

    if (!enrollment) {
      throw createHttpError(404, 'Bạn chưa đăng ký lớp học phần này.');
    }

    await tx.courseEnrollment.delete({
      where: { id: enrollment.id },
    });

    await tx.courseClass.updateMany({
      where: {
        id: classId,
        enrolledCount: { gt: 0 },
      },
      data: {
        enrolledCount: { decrement: 1 },
      },
    });

    const cc = enrollment.courseClass;
    await tx.scheduleItem.deleteMany({
      where: {
        userId: uid,
        courseCode: cc.courseCode,
        dayOfWeek: cc.dayOfWeek,
        startPeriod: cc.startPeriod,
      },
    });

    return cc;
  });
}

module.exports = {
  listOpenClasses,
  registerForClass,
  dropClassEnrollment,
};
