const prisma = require('../prismaClient');

const ALLOWED_COLORS = ['blue', 'emerald', 'amber', 'purple', 'rose', 'cyan'];

const SAMPLE_SCHEDULE_ITEMS = [
  {
    courseCode: 'IT3080',
    courseName: 'Công nghệ Phần mềm',
    room: 'A2.301',
    lecturer: 'TS. Nguyễn Minh Hoàng',
    dayOfWeek: 2,
    startPeriod: 1,
    periodCount: 3,
    color: 'blue',
  },
  {
    courseCode: 'IT3110',
    courseName: 'Phát triển Ứng dụng Web',
    room: 'B1.204',
    lecturer: 'ThS. Trần Thị Lan',
    dayOfWeek: 3,
    startPeriod: 4,
    periodCount: 3,
    color: 'emerald',
  },
  {
    courseCode: 'IT3210',
    courseName: 'Trí tuệ nhân tạo',
    room: 'A3.105',
    lecturer: 'TS. Lê Văn Tùng',
    dayOfWeek: 4,
    startPeriod: 7,
    periodCount: 3,
    color: 'purple',
  },
  {
    courseCode: 'IT3250',
    courseName: 'An toàn thông tin',
    room: 'C1.402',
    lecturer: 'ThS. Phạm Quốc Bảo',
    dayOfWeek: 5,
    startPeriod: 2,
    periodCount: 3,
    color: 'amber',
  },
  {
    courseCode: 'IT3280',
    courseName: 'Phát triển Ứng dụng Di động',
    room: 'PM.03',
    lecturer: 'ThS. Võ Hải Nam',
    dayOfWeek: 6,
    startPeriod: 7,
    periodCount: 4,
    color: 'cyan',
  },
];

const SAMPLE_EXAMS = [
  {
    courseCode: 'IT3080',
    courseName: 'Công nghệ Phần mềm',
    examDate: new Date('2027-01-18T00:00:00.000Z'),
    startTime: '07:30',
    room: 'Hội trường A1',
    examFormat: 'Tự luận',
    seatNumber: '12',
    note: 'Mang theo thẻ sinh viên',
  },
  {
    courseCode: 'IT3110',
    courseName: 'Phát triển Ứng dụng Web',
    examDate: new Date('2027-01-22T00:00:00.000Z'),
    startTime: '13:30',
    room: 'Phòng máy PM.02',
    examFormat: 'Thực hành',
    seatNumber: '08',
    note: 'Thi trên máy tính',
  },
];

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function getScheduleOverview(userId) {
  const uid = Number(userId);
  const [scheduleItems, examSchedules] = await Promise.all([
    prisma.scheduleItem.findMany({
      where: { userId: uid },
      orderBy: [{ dayOfWeek: 'asc' }, { startPeriod: 'asc' }],
    }),
    prisma.examSchedule.findMany({
      where: { userId: uid },
      orderBy: [{ examDate: 'asc' }, { startTime: 'asc' }],
    }),
  ]);

  const weekSet = new Set();
  for (const item of scheduleItems) {
    if (item.weekLabel) weekSet.add(item.weekLabel);
  }
  const weeks = Array.from(weekSet).sort((a, b) => {
    const na = Number((a.match(/Tuần\s*(\d+)/i) || [])[1] || 999);
    const nb = Number((b.match(/Tuần\s*(\d+)/i) || [])[1] || 999);
    return na - nb;
  });

  return { scheduleItems, examSchedules, weeks };
}

async function addScheduleItem(userId, payload) {
  const uid = Number(userId);
  const courseCode = typeof payload.courseCode === 'string' ? payload.courseCode.trim().toUpperCase() : '';
  const courseName = typeof payload.courseName === 'string' ? payload.courseName.trim() : '';
  const room = typeof payload.room === 'string' ? payload.room.trim() : '';
  const lecturer = typeof payload.lecturer === 'string' ? payload.lecturer.trim() : '';
  const dayOfWeek = Number(payload.dayOfWeek);
  const startPeriod = Number(payload.startPeriod);
  const periodCount = Number(payload.periodCount);
  const color = ALLOWED_COLORS.includes(payload.color) ? payload.color : 'blue';

  if (!courseCode || !courseName || !room) {
    throw createHttpError(400, 'Vui lòng nhập đầy đủ mã học phần, tên môn học và phòng học.');
  }

  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 2 || dayOfWeek > 8) {
    throw createHttpError(400, 'Thứ trong tuần phải từ Thứ 2 (2) đến Chủ nhật (8).');
  }

  if (!Number.isInteger(startPeriod) || startPeriod < 1 || startPeriod > 12) {
    throw createHttpError(400, 'Tiết bắt đầu phải nằm trong khoảng từ tiết 1 đến tiết 12.');
  }

  if (!Number.isInteger(periodCount) || periodCount < 1 || startPeriod + periodCount - 1 > 12) {
    throw createHttpError(400, 'Số tiết không hợp lệ hoặc vượt quá tiết 12 trong ngày.');
  }

  const newEndPeriod = startPeriod + periodCount - 1;

  return prisma.$transaction(async (tx) => {
    const sameDayItems = await tx.scheduleItem.findMany({
      where: { userId: uid, dayOfWeek },
    });

    const conflict = sameDayItems.find((item) => {
      const itemEnd = item.startPeriod + item.periodCount - 1;
      return startPeriod <= itemEnd && newEndPeriod >= item.startPeriod;
    });

    if (conflict) {
      const conflictEnd = conflict.startPeriod + conflict.periodCount - 1;
      throw createHttpError(
        409,
        `Trùng lịch với môn ${conflict.courseCode} (${conflict.courseName}) từ tiết ${conflict.startPeriod} đến tiết ${conflictEnd}.`
      );
    }

    return tx.scheduleItem.create({
      data: {
        userId: uid,
        courseCode,
        courseName,
        room,
        lecturer: lecturer || null,
        dayOfWeek,
        startPeriod,
        periodCount,
        color,
      },
    });
  });
}

async function deleteScheduleItem(userId, itemId) {
  const uid = Number(userId);
  const id = Number(itemId);
  if (!Number.isInteger(id) || id <= 0) {
    throw createHttpError(400, 'Mã lịch học không hợp lệ.');
  }

  const existing = await prisma.scheduleItem.findUnique({ where: { id } });
  if (!existing || existing.userId !== uid) {
    throw createHttpError(404, 'Không tìm thấy môn học trong thời khóa biểu.');
  }

  await prisma.scheduleItem.delete({ where: { id } });
}

async function seedSampleSchedule(userId) {
  const uid = Number(userId);
  return prisma.$transaction(async (tx) => {
    const existingScheduleCount = await tx.scheduleItem.count({ where: { userId: uid } });
    if (existingScheduleCount === 0) {
      await tx.scheduleItem.createMany({
        data: SAMPLE_SCHEDULE_ITEMS.map((item) => ({ userId: uid, ...item })),
      });
    }

    const existingExamCount = await tx.examSchedule.count({ where: { userId: uid } });
    if (existingExamCount === 0) {
      await tx.examSchedule.createMany({
        data: SAMPLE_EXAMS.map((exam) => ({ userId: uid, ...exam })),
      });
    }

    const [scheduleItems, examSchedules] = await Promise.all([
      tx.scheduleItem.findMany({
        where: { userId: uid },
        orderBy: [{ dayOfWeek: 'asc' }, { startPeriod: 'asc' }],
      }),
      tx.examSchedule.findMany({
        where: { userId: uid },
        orderBy: [{ examDate: 'asc' }, { startTime: 'asc' }],
      }),
    ]);

    return { scheduleItems, examSchedules };
  });
}

async function getExamSchedules(userId) {
  return prisma.examSchedule.findMany({
    where: { userId: Number(userId) },
    orderBy: [{ examDate: 'asc' }, { startTime: 'asc' }],
  });
}

async function addExamSchedule(userId, payload) {
  const uid = Number(userId);
  const courseCode = typeof payload.courseCode === 'string' ? payload.courseCode.trim().toUpperCase() : '';
  const courseName = typeof payload.courseName === 'string' ? payload.courseName.trim() : '';
  const startTime = typeof payload.startTime === 'string' ? payload.startTime.trim() : '';
  const room = typeof payload.room === 'string' ? payload.room.trim() : '';
  const examFormat =
    typeof payload.examFormat === 'string' && payload.examFormat.trim()
      ? payload.examFormat.trim()
      : 'Tự luận';
  const seatNumber = typeof payload.seatNumber === 'string' ? payload.seatNumber.trim() : '';
  const note = typeof payload.note === 'string' ? payload.note.trim() : '';

  if (!courseCode || !courseName || !payload.examDate || !startTime || !room) {
    throw createHttpError(400, 'Vui lòng nhập đầy đủ mã học phần, tên môn, ngày thi, giờ thi và phòng thi.');
  }

  const parsedDate = new Date(payload.examDate);
  if (Number.isNaN(parsedDate.getTime())) {
    throw createHttpError(400, 'Ngày thi không hợp lệ.');
  }

  if (!/^\d{2}:\d{2}$/.test(startTime)) {
    throw createHttpError(400, 'Giờ thi phải có định dạng HH:mm (vd: 07:30).');
  }

  return prisma.examSchedule.create({
    data: {
      userId: uid,
      courseCode,
      courseName,
      examDate: parsedDate,
      startTime,
      room,
      examFormat,
      seatNumber: seatNumber || null,
      note: note || null,
    },
  });
}

async function deleteExamSchedule(userId, examId) {
  const uid = Number(userId);
  const id = Number(examId);
  if (!Number.isInteger(id) || id <= 0) {
    throw createHttpError(400, 'Mã lịch thi không hợp lệ.');
  }

  const existing = await prisma.examSchedule.findUnique({ where: { id } });
  if (!existing || existing.userId !== uid) {
    throw createHttpError(404, 'Không tìm thấy lịch thi cần xóa.');
  }

  await prisma.examSchedule.delete({ where: { id } });
}

module.exports = {
  getScheduleOverview,
  addScheduleItem,
  deleteScheduleItem,
  seedSampleSchedule,
  getExamSchedules,
  addExamSchedule,
  deleteExamSchedule,
};
