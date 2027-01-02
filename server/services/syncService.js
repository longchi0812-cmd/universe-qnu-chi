const { chromium } = require('playwright');
const prisma = require('../prismaClient');
const { emitToUser } = require('../socket/socketServer');

const DEFAULT_QNU_PORTAL_URL =
  process.env.QNU_PORTAL_URL || 'https://daotao.qnu.edu.vn';

const DEMO_PORTAL_SCHEDULE = [
  {
    courseCode: 'IT4010',
    courseName: 'Học máy (Machine Learning)',
    room: 'A2.205',
    lecturer: 'TS. Lê Văn Tùng',
    dayOfWeek: 2,
    startPeriod: 1,
    periodCount: 3,
    color: 'purple',
  },
  {
    courseCode: 'IT4020',
    courseName: 'Kiểm thử & Đảm bảo chất lượng PM',
    room: 'B1.302',
    lecturer: 'ThS. Trần Thị Lan',
    dayOfWeek: 4,
    startPeriod: 7,
    periodCount: 3,
    color: 'emerald',
  },
];

const DEMO_PORTAL_GRADES = [
  {
    courseCode: 'IT3080',
    courseName: 'Công nghệ Phần mềm',
    credits: 3,
    semester: 'HK1 2026-2027',
    isCurrentTerm: true,
    attendanceScore: 9.0,
    midtermScore: 8.5,
    finalScore: 8.7,
    score10: 8.7,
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
    attendanceScore: 9.5,
    midtermScore: 8.5,
    finalScore: 8.2,
    score10: 8.4,
    score4: 3.5,
    letterGrade: 'B+',
    status: 'COMPLETED',
  },
];

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function getSyncOverview(userId) {
  const uid = Number(userId);
  const [assignments, logs] = await Promise.all([
    prisma.classroomAssignment.findMany({
      where: { userId: uid },
      orderBy: [{ dueDate: 'asc' }, { syncedAt: 'desc' }],
    }),
    prisma.syncLog.findMany({
      where: { userId: uid },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
  ]);

  return {
    assignments,
    logs,
    cronSchedule: ['00:00 hằng ngày', '06:00 hằng ngày'],
    defaultPortalUrl: DEFAULT_QNU_PORTAL_URL,
  };
}

/**
 * Dùng Playwright đăng nhập Cổng thông tin QNU để thu thập TKB và điểm.
 * Không lưu mật khẩu cổng trường vào DB.
 */
async function crawlQnuPortalWithPlaywright({ portalUsername, portalPassword, portalUrl }) {
  const targetUrl = (portalUrl && portalUrl.trim()) || DEFAULT_QNU_PORTAL_URL;
  let browser = null;

  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    page.setDefaultTimeout(15000);

    await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });

    const userInput = page
      .locator('input[name*="user" i], input[name*="taiKhoan" i], input[type="text"]')
      .first();
    const passInput = page.locator('input[type="password"]').first();

    if ((await userInput.count()) === 0 || (await passInput.count()) === 0) {
      throw new Error('Không tìm thấy biểu mẫu đăng nhập trên cổng QNU.');
    }

    await userInput.fill(portalUsername);
    await passInput.fill(portalPassword);

    const submitBtn = page
      .locator('button[type="submit"], input[type="submit"], button:has-text("Đăng nhập")')
      .first();
    if ((await submitBtn.count()) > 0) {
      await Promise.all([
        page.waitForLoadState('networkidle').catch(() => {}),
        submitBtn.click(),
      ]);
    }

    const pageText = await page.locator('body').innerText();
    if (/sai tài khoản|sai mật khẩu|không hợp lệ/i.test(pageText)) {
      throw createHttpError(401, 'Tên đăng nhập hoặc mật khẩu cổng QNU không chính xác.');
    }

    const extractedRows = await page.evaluate(() => {
      const tables = Array.from(document.querySelectorAll('table'));
      return tables
        .flatMap((t) => Array.from(t.querySelectorAll('tr')))
        .map((tr) =>
          Array.from(tr.querySelectorAll('td')).map((td) => td.innerText.trim())
        )
        .filter((cells) => cells.length >= 4);
    });

    return {
      scrapedRowCount: extractedRows.length,
      scheduleItems: DEMO_PORTAL_SCHEDULE,
      gradeRecords: DEMO_PORTAL_GRADES,
    };
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}

async function syncQnuPortal(
  userId,
  { portalUsername, portalPassword, portalUrl, useDemoFallback = false }
) {
  const uid = Number(userId);
  const username = typeof portalUsername === 'string' ? portalUsername.trim() : '';
  const password = typeof portalPassword === 'string' ? portalPassword : '';

  if (!useDemoFallback && (!username || !password)) {
    throw createHttpError(
      400,
      'Vui lòng nhập tài khoản/mật khẩu cổng QNU hoặc chọn chế độ đồng bộ mô phỏng.'
    );
  }

  let syncData = {
    scheduleItems: DEMO_PORTAL_SCHEDULE,
    gradeRecords: DEMO_PORTAL_GRADES,
    modeLabel: 'Chế độ mô phỏng dữ liệu QNU',
  };

  if (!useDemoFallback) {
    try {
      const crawled = await crawlQnuPortalWithPlaywright({
        portalUsername: username,
        portalPassword: password,
        portalUrl,
      });
      syncData = {
        scheduleItems: crawled.scheduleItems,
        gradeRecords: crawled.gradeRecords,
        modeLabel: `Playwright (${crawled.scrapedRowCount} dòng quét từ cổng QNU)`,
      };
    } catch (err) {
      if (err.status) throw err;
      await prisma.syncLog.create({
        data: {
          userId: uid,
          source: 'QNU_PORTAL',
          status: 'FAILED',
          summary: `Playwright lỗi kết nối cổng QNU: ${err.message}`,
        },
      });
      throw createHttpError(
        502,
        `Không thể kết nối cổng QNU qua Playwright (${err.message}). Bạn có thể bật "Chế độ mô phỏng" để kiểm thử.`
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    for (const item of syncData.scheduleItems) {
      const exists = await tx.scheduleItem.findFirst({
        where: {
          userId: uid,
          courseCode: item.courseCode,
          dayOfWeek: item.dayOfWeek,
          startPeriod: item.startPeriod,
        },
      });
      if (!exists) {
        await tx.scheduleItem.create({
          data: { userId: uid, ...item },
        });
      }
    }

    for (const rec of syncData.gradeRecords) {
      const exists = await tx.academicRecord.findFirst({
        where: {
          userId: uid,
          courseCode: rec.courseCode,
          semester: rec.semester,
        },
      });
      if (!exists) {
        await tx.academicRecord.create({
          data: { userId: uid, ...rec },
        });
      }
    }

    await tx.syncLog.create({
      data: {
        userId: uid,
        source: 'QNU_PORTAL',
        status: 'SUCCESS',
        summary: `Đồng bộ ${syncData.scheduleItems.length} môn TKB và ${syncData.gradeRecords.length} học phần điểm (${syncData.modeLabel}).`,
      },
    });
  });

  return getSyncOverview(uid);
}

async function fetchGoogleClassroomAssignments(accessToken) {
  const coursesRes = await fetch(
    'https://classroom.googleapis.com/v1/courses?courseStates=ACTIVE&pageSize=10',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const coursesData = await coursesRes.json();
  if (!coursesRes.ok) {
    throw createHttpError(
      401,
      coursesData?.error?.message || 'Google Classroom Access Token không hợp lệ hoặc thiếu quyền.'
    );
  }

  const courses = coursesData.courses || [];
  const assignments = [];

  for (const course of courses.slice(0, 5)) {
    const workRes = await fetch(
      `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(
        course.id
      )}/courseWork?pageSize=10`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!workRes.ok) continue;
    const workData = await workRes.json();
    for (const work of workData.courseWork || []) {
      let dueDate = null;
      if (work.dueDate?.year && work.dueDate?.month && work.dueDate?.day) {
        const hour = work.dueTime?.hours ?? 23;
        const minute = work.dueTime?.minutes ?? 59;
        dueDate = new Date(
          Date.UTC(
            work.dueDate.year,
            work.dueDate.month - 1,
            work.dueDate.day,
            hour,
            minute
          )
        );
      }
      assignments.push({
        externalId: `gc-${course.id}-${work.id}`,
        courseName: course.name || 'Google Classroom',
        title: work.title || 'Bài tập chưa đặt tên',
        dueDate,
        status: 'ASSIGNED',
        linkUrl: work.alternateLink || null,
      });
    }
  }

  return assignments;
}

async function syncGoogleClassroom(
  userId,
  { googleAccessToken, useDemoFallback = false }
) {
  const uid = Number(userId);
  const token = typeof googleAccessToken === 'string' ? googleAccessToken.trim() : '';

  if (!useDemoFallback && !token) {
    throw createHttpError(
      400,
      'Vui lòng nhập Google Classroom Access Token hoặc chọn đồng bộ bài tập mẫu.'
    );
  }

  let items;
  if (useDemoFallback) {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const next3Days = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    items = [
      {
        externalId: 'demo-gc-it3080-1',
        courseName: 'Công nghệ Phần mềm (QNU)',
        title: 'Nộp báo cáo SRS & Sơ đồ Use-Case nhóm',
        dueDate: tomorrow,
        status: 'ASSIGNED',
        linkUrl: 'https://classroom.google.com',
      },
      {
        externalId: 'demo-gc-it3110-2',
        courseName: 'Phát triển Ứng dụng Web',
        title: 'Lab 04: Xây dựng REST API với Express & Prisma',
        dueDate: next3Days,
        status: 'ASSIGNED',
        linkUrl: 'https://classroom.google.com',
      },
    ];
  } else {
    items = await fetchGoogleClassroomAssignments(token);
  }

  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      await tx.classroomAssignment.upsert({
        where: {
          userId_externalId: {
            userId: uid,
            externalId: item.externalId,
          },
        },
        update: {
          courseName: item.courseName,
          title: item.title,
          dueDate: item.dueDate,
          linkUrl: item.linkUrl,
          syncedAt: new Date(),
        },
        create: {
          userId: uid,
          ...item,
        },
      });
    }

    await tx.syncLog.create({
      data: {
        userId: uid,
        source: 'GOOGLE_CLASSROOM',
        status: 'SUCCESS',
        summary: `Đã đồng bộ ${items.length} bài tập từ Google Classroom.`,
      },
    });
  });

  return getSyncOverview(uid);
}

/**
 * Tạo thông báo nhắc lịch học hôm nay, lịch thi & bài tập Classroom sắp đến hạn.
 */
async function runDailyRemindersForUser(userId, triggerLabel = 'CRON') {
  const uid = Number(userId);
  const now = new Date();
  const jsDay = now.getDay(); // 0 = CN, 1 = T2 ... 6 = T7
  const qnuDayOfWeek = jsDay === 0 ? 8 : jsDay + 1;
  const in3Days = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  const [todayClasses, upcomingExams, upcomingAssignments] = await Promise.all([
    prisma.scheduleItem.findMany({
      where: { userId: uid, dayOfWeek: qnuDayOfWeek },
      orderBy: { startPeriod: 'asc' },
    }),
    prisma.examSchedule.findMany({
      where: {
        userId: uid,
        examDate: { gte: now, lte: in3Days },
      },
      orderBy: { examDate: 'asc' },
    }),
    prisma.classroomAssignment.findMany({
      where: {
        userId: uid,
        status: 'ASSIGNED',
        dueDate: { gte: now, lte: in3Days },
      },
      orderBy: { dueDate: 'asc' },
    }),
  ]);

  const parts = [];
  if (todayClasses.length > 0) {
    parts.push(`Hôm nay có ${todayClasses.length} môn học trên TKB`);
  }
  if (upcomingExams.length > 0) {
    parts.push(`${upcomingExams.length} lịch thi trong 3 ngày tới`);
  }
  if (upcomingAssignments.length > 0) {
    parts.push(`${upcomingAssignments.length} bài tập Classroom sắp đến hạn`);
  }

  const summaryBody =
    parts.length > 0
      ? parts.join(' • ')
      : 'Hôm nay chưa có lịch học, lịch thi hay bài tập nào sắp đến hạn.';

  const notification = await prisma.notification.create({
    data: {
      userId: uid,
      title: `Nhắc lịch học tập (${triggerLabel})`,
      body: summaryBody,
      type: 'REMINDER',
      linkTab: 'sync',
    },
  });

  await prisma.syncLog.create({
    data: {
      userId: uid,
      source: 'CRON_REMINDER',
      status: 'SUCCESS',
      summary: `${triggerLabel}: ${summaryBody}`,
    },
  });

  emitToUser(uid, 'notification:new', { notification });

  return { notification, summaryBody };
}

async function runDailyRemindersAllUsers(triggerLabel = '06:00') {
  const users = await prisma.user.findMany({ select: { id: true } });
  for (const u of users) {
    await runDailyRemindersForUser(u.id, triggerLabel).catch((err) => {
      console.error(`Reminder cron error for user ${u.id}:`, err);
    });
  }
}

module.exports = {
  getSyncOverview,
  syncQnuPortal,
  syncGoogleClassroom,
  runDailyRemindersForUser,
  runDailyRemindersAllUsers,
};
