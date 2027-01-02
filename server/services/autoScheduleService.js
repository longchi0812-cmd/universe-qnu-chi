const prisma = require('../prismaClient');

const DAYS = [2, 3, 4, 5, 6]; // Thứ 2 -> Thứ 6
const ROOMS = ['A101', 'A102', 'A201', 'A202', 'B101', 'B102', 'Lab IT 1', 'Lab IT 2'];
const LAB_ROOMS = ['Lab IT 1', 'Lab IT 2', 'A101', 'A102', 'A201', 'A202', 'B101', 'B102'];

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function periodsOverlap(startA, countA, startB, countB) {
  const endA = startA + countA - 1;
  const endB = startB + countB - 1;
  return startA <= endB && startB <= endA;
}

/**
 * Danh sách tiết bắt đầu hợp lệ không vắt qua giờ nghỉ trưa (tiết 5 -> 6).
 */
function getCandidateStartPeriods(periodCount) {
  const count = Math.max(1, Number(periodCount) || 2);
  const candidates = [];

  for (let start = 1; start <= 5 - count + 1; start += 1) {
    candidates.push(start);
  }
  for (let start = 6; start <= 10 - count + 1; start += 1) {
    candidates.push(start);
  }
  return candidates;
}

function detectConflicts(classes) {
  const conflicts = [];

  for (let i = 0; i < classes.length; i += 1) {
    for (let j = i + 1; j < classes.length; j += 1) {
      const a = classes[i];
      const b = classes[j];
      if (a.dayOfWeek !== b.dayOfWeek) continue;
      if (!periodsOverlap(a.startPeriod, a.periodCount, b.startPeriod, b.periodCount)) continue;

      if (a.room === b.room) {
        conflicts.push({
          type: 'ROOM',
          message: `Trùng phòng ${a.room} (Thứ ${a.dayOfWeek}): ${a.classCode} và ${b.classCode}`,
        });
      }
      if (a.lecturer === b.lecturer) {
        conflicts.push({
          type: 'LECTURER',
          message: `Trùng giảng viên ${a.lecturer} (Thứ ${a.dayOfWeek}): ${a.classCode} và ${b.classCode}`,
        });
      }
    }
  }

  return conflicts;
}

function buildScheduleStats(classes) {
  const byDay = { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, other: 0 };
  for (const c of classes) {
    if (byDay[c.dayOfWeek] !== undefined) {
      byDay[c.dayOfWeek] += 1;
    } else {
      byDay.other += 1;
    }
  }
  return byDay;
}

async function getAdminScheduleOverview() {
  const classes = await prisma.courseClass.findMany({
    orderBy: [{ dayOfWeek: 'asc' }, { startPeriod: 'asc' }, { classCode: 'asc' }],
  });

  return {
    classes,
    conflicts: detectConflicts(classes),
    byDay: buildScheduleStats(classes),
    availableDays: DAYS,
    availableRooms: ROOMS,
  };
}

function isLabCourse(courseClass) {
  const text = `${courseClass.courseName} ${courseClass.classCode}`.toLowerCase();
  return (
    text.includes('thực hành') ||
    text.includes('lab') ||
    text.includes('lập trình') ||
    text.includes('cơ sở dữ liệu') ||
    text.includes('web')
  );
}

/**
 * Thuật toán xếp Thời khóa biểu tự động (Thứ 2-6, phòng A101-Lab IT 2, tiết 1-10).
 * Ưu tiên rải đều các ngày trong tuần và đảm bảo không trùng phòng, không trùng giảng viên.
 */
async function autoScheduleAllClasses() {
  const classes = await prisma.courseClass.findMany({
    orderBy: [{ periodCount: 'desc' }, { courseCode: 'asc' }, { classCode: 'asc' }],
  });

  if (classes.length === 0) {
    throw createHttpError(
      400,
      'Chưa có lớp học phần nào trong hệ thống. Hãy mở tab Đăng ký học phần để tạo dữ liệu mẫu trước.'
    );
  }

  const assigned = [];
  const dayLoad = { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };

  for (const cls of classes) {
    const orderedDays = [...DAYS].sort((d1, d2) => dayLoad[d1] - dayLoad[d2]);
    const orderedRooms = isLabCourse(cls) ? LAB_ROOMS : ROOMS;
    const candidateStarts = getCandidateStartPeriods(cls.periodCount);

    let chosenSlot = null;

    for (const day of orderedDays) {
      for (const start of candidateStarts) {
        for (const room of orderedRooms) {
          const hasConflict = assigned.some((item) => {
            if (item.dayOfWeek !== day) return false;
            if (!periodsOverlap(item.startPeriod, item.periodCount, start, cls.periodCount)) {
              return false;
            }
            return item.room === room || item.lecturer === cls.lecturer;
          });

          if (!hasConflict) {
            chosenSlot = { dayOfWeek: day, startPeriod: start, room };
            break;
          }
        }
        if (chosenSlot) break;
      }
      if (chosenSlot) break;
    }

    if (!chosenSlot) {
      throw createHttpError(
        409,
        `Không đủ khung giờ/phòng trống để xếp không xung đột cho lớp ${cls.classCode}.`
      );
    }

    dayLoad[chosenSlot.dayOfWeek] += 1;
    assigned.push({
      ...cls,
      ...chosenSlot,
    });
  }

  await prisma.$transaction(
    assigned.map((item) =>
      prisma.courseClass.update({
        where: { id: item.id },
        data: {
          dayOfWeek: item.dayOfWeek,
          room: item.room,
          startPeriod: item.startPeriod,
        },
      })
    )
  );

  const updated = await getAdminScheduleOverview();
  return {
    scheduledCount: assigned.length,
    ...updated,
  };
}

module.exports = {
  getAdminScheduleOverview,
  autoScheduleAllClasses,
};
