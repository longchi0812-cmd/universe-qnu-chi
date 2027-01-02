const { chromium } = require('playwright');
const prisma = require('../prismaClient');
const { emitToUser } = require('../socket/socketServer');

const DEFAULT_QNU_PORTAL_URL =
  process.env.QNU_PORTAL_URL || 'https://daotao.qnu.edu.vn/login';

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
    hasClassroomRefreshToken: Boolean(process.env.GOOGLE_CLASSROOM_REFRESH_TOKEN),
  };
}

async function parseCourseClassScheduleTable(page) {
  return page.evaluate(() => {
    const COLORS = ['blue', 'emerald', 'purple', 'amber', 'cyan', 'rose'];
    const DAY_MAP = {
      'thứ hai': 2,
      'thứ 2': 2,
      'thứ ba': 3,
      'thứ 3': 3,
      'thứ tư': 4,
      'thứ 4': 4,
      'thứ năm': 5,
      'thứ 5': 5,
      'thứ sáu': 6,
      'thứ 6': 6,
      'thứ bảy': 7,
      'thứ 7': 7,
      'chủ nhật': 8,
      cn: 8,
    };

    const parseVnDateMs = (str) => {
      const m = String(str || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
      if (!m) return null;
      return Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    };

    // Đọc danh sách các tuần từ phần ghi chú "Tuần 1 (24/08/2026->30/08/2026)..."
    const bodyText = document.body.innerText || '';
    const weekDefs = [];
    const weekRegex = /Tuần\s*(\d+)\s*\((\d{2}\/\d{2}\/\d{4})\s*(?:->|-|→)\s*(\d{2}\/\d{2}\/\d{4})\)/gi;
    let wm;
    while ((wm = weekRegex.exec(bodyText)) !== null) {
      const startMs = parseVnDateMs(wm[2]);
      const endMs = parseVnDateMs(wm[3]);
      if (startMs !== null && endMs !== null) {
        weekDefs.push({
          num: Number(wm[1]),
          label: `Tuần ${wm[1]} (${wm[2]} - ${wm[3]})`,
          startMs,
          endMs,
        });
      }
    }

    const results = [];
    const seen = new Set();
    const tables = Array.from(document.querySelectorAll('table'));

    for (const table of tables) {
      const rows = Array.from(table.querySelectorAll('tr'));
      let currentCourseCode = '';
      let currentCourseName = '';
      let currentLecturer = null;

      for (const tr of rows) {
        const cells = Array.from(tr.querySelectorAll('td')).map((td) =>
          td.innerText.replace(/\s+/g, ' ').trim()
        );
        if (cells.length < 4) continue;

        if (/^\d+$/.test(cells[0]) && cells[1].includes('-')) {
          const splitIdx = cells[1].indexOf('-');
          currentCourseCode = cells[1].slice(0, splitIdx).trim();
          currentCourseName = cells[1].slice(splitIdx + 1).trim();
          currentLecturer = cells[2] || null;
        }

        if (!currentCourseName) continue;

        const dayCell = cells.find((c) => DAY_MAP[c.toLowerCase()]);
        const periodCell = cells.find((c) =>
          /(\d{1,2})\s*(?:\([^)]*\))?\s*(?:->|-|→)\s*(\d{1,2})/.test(c)
        );
        if (!dayCell || !periodCell) continue;

        const dayOfWeek = DAY_MAP[dayCell.toLowerCase()];
        const pMatch = periodCell.match(
          /(\d{1,2})\s*(?:\([^)]*\))?\s*(?:->|-|→)\s*(\d{1,2})/
        );
        if (!pMatch) continue;

        const p1 = Number(pMatch[1]);
        const p2 = Number(pMatch[2]);
        if (p1 < 1 || p1 > 12 || p2 < p1 || p2 > 12) continue;

        const periodIdx = cells.indexOf(periodCell);
        const rawRoom =
          periodIdx >= 0 && cells[periodIdx + 1] ? cells[periodIdx + 1] : 'QNU';

        const dateRangeCell = cells.find((c) =>
          /\d{2}\/\d{2}\/\d{4}\s*(?:->|-|→)\s*\d{2}\/\d{2}\/\d{4}/.test(c)
        );
        let matchedWeeks = ['Tuần hiện tại'];

        if (weekDefs.length > 0 && dateRangeCell) {
          const dm = dateRangeCell.match(
            /(\d{2}\/\d{2}\/\d{4})\s*(?:->|-|→)\s*(\d{2}\/\d{2}\/\d{4})/
          );
          if (dm) {
            const rStart = parseVnDateMs(dm[1]);
            const rEnd = parseVnDateMs(dm[2]);
            if (rStart !== null && rEnd !== null) {
              const overlapping = weekDefs.filter(
                (w) => w.startMs <= rEnd && w.endMs >= rStart
              );
              if (overlapping.length > 0) {
                matchedWeeks = overlapping.map((w) => w.label);
              }
            }
          }
        } else if (weekDefs.length > 0) {
          matchedWeeks = weekDefs.map((w) => w.label);
        }

        const colorIdx =
          currentCourseCode.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
          COLORS.length;

        for (const weekLabel of matchedWeeks) {
          const dedupKey = `${weekLabel}|${currentCourseCode}|${dayOfWeek}|${p1}|${p2}`;
          if (seen.has(dedupKey)) continue;
          seen.add(dedupKey);

          results.push({
            weekLabel,
            courseCode: currentCourseCode.slice(0, 20),
            courseName: currentCourseName.slice(0, 120),
            room: rawRoom.slice(0, 60),
            lecturer: currentLecturer,
            dayOfWeek,
            startPeriod: p1,
            periodCount: p2 - p1 + 1,
            color: COLORS[colorIdx],
          });
        }
      }
    }

    return results;
  });
}

async function parseScheduleTablesFromPage(page) {
  return page.evaluate(() => {
    const COLORS = ['blue', 'emerald', 'purple', 'amber', 'cyan', 'rose'];
    const results = [];
    const tables = Array.from(document.querySelectorAll('table'));

    // 1. Ưu tiên parse lưới TKB tuần (các ô chứa "-Môn: Tên (Mã)")
    for (const table of tables) {
      const headerCells = Array.from(
        table.querySelectorAll('thead th, thead td, tr:first-child th, tr:first-child td')
      ).map((el) => el.innerText.replace(/\s+/g, ' ').trim());

      const dayColMap = new Map();
      headerCells.forEach((h, idx) => {
        const m = h.match(/Thứ\s*([2-7])/i);
        if (m) dayColMap.set(idx, Number(m[1]));
        else if (/Chủ\s*nhật|CN/i.test(h)) dayColMap.set(idx, 8);
      });

      const rows = Array.from(table.querySelectorAll('tbody tr'));
      const dataRows = rows.length > 0 ? rows : Array.from(table.querySelectorAll('tr'));

      for (const tr of dataRows) {
        const cells = Array.from(tr.querySelectorAll('td'));
        cells.forEach((td, colIdx) => {
          const cellText = td.innerText || '';
          if (!cellText.includes('-Môn:')) return;

          const dayOfWeek =
            dayColMap.get(colIdx) || (colIdx >= 1 && colIdx <= 7 ? colIdx + 1 : 2);

          const blocks = cellText
            .split(/(?=-Môn:)/g)
            .filter((b) => b.trim().startsWith('-Môn:'));

          for (const block of blocks) {
            const subjectMatch = block.match(/-Môn:\s*(.+?)\s*\(([^)]+)\)/);
            if (!subjectMatch) continue;

            const courseName = subjectMatch[1].trim();
            const courseCode = subjectMatch[2].trim();

            const periodMatch = block.match(/-Tiết:\s*(\d{1,2})\s*(?:->|-|→)\s*(\d{1,2})/);
            if (!periodMatch) continue;

            const p1 = Number(periodMatch[1]);
            const p2 = Number(periodMatch[2]);
            if (p1 < 1 || p1 > 12 || p2 < p1 || p2 > 12) continue;

            const roomMatch = block.match(/-Phòng:\s*([^\r\n]+)/);
            const gvMatch = block.match(/-GV:\s*([^\r\n]+)/);
            const groupMatch = block.match(/-Nhóm:\s*([^\r\n]+)/);

            const room = roomMatch
              ? roomMatch[1].trim()
              : groupMatch
              ? `Nhóm ${groupMatch[1].trim()}`
              : 'QNU';
            const lecturer = gvMatch ? gvMatch[1].trim() : null;

            const colorIdx =
              courseCode.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
              COLORS.length;

            results.push({
              courseCode: courseCode.slice(0, 20),
              courseName: courseName.slice(0, 120),
              room: room.slice(0, 60),
              lecturer,
              dayOfWeek,
              startPeriod: p1,
              periodCount: p2 - p1 + 1,
              color: COLORS[colorIdx],
            });
          }
        });
      }
    }

    return results;
  });
}

async function parseMarksTablesFromPage(page) {
  return page.evaluate(() => {
    const LETTER_TO_4 = {
      'A+': 4.0,
      A: 4.0,
      'B+': 3.5,
      B: 3.0,
      'C+': 2.5,
      C: 2.0,
      'D+': 1.5,
      D: 1.0,
      F: 0.0,
    };

    const parseFloatOrNull = (raw) => {
      if (!raw) return null;
      const n = Number(String(raw).trim().replace(',', '.'));
      return Number.isFinite(n) ? n : null;
    };

    const results = [];
    const seenKeys = new Set();
    const tables = Array.from(document.querySelectorAll('table'));
    let currentSemester = 'HK1 2026-2027';

    for (const table of tables) {
      const allRows = Array.from(table.querySelectorAll('tr'));

      for (const tr of allRows) {
        const rowText = tr.innerText.replace(/\s+/g, ' ').trim();
        const semMatch = rowText.match(/Năm học:\s*([\d-]+)\s*-\s*Học kỳ:\s*(HK\d+)/i);
        if (semMatch) {
          const year = semMatch[1];
          const hkNum = semMatch[2].replace(/^HK0?/i, 'HK');
          currentSemester = `${hkNum} ${year}`;
          continue;
        }

        const cells = Array.from(tr.querySelectorAll('td')).map((td) =>
          td.innerText.replace(/\s+/g, ' ').trim()
        );
        if (cells.length < 7 || !/^\d+$/.test(cells[0]) || !/^[A-Za-z0-9]{5,12}$/.test(cells[1])) {
          continue;
        }

        const courseCode = cells[1];
        const courseName = cells[2];
        const creditsRaw = Number(cells[3]);
        const credits = Number.isInteger(creditsRaw) && creditsRaw > 0 ? creditsRaw : 3;
        const score10 = parseFloatOrNull(cells[4]);
        let score4 = parseFloatOrNull(cells[5]);
        const letterRaw = (cells[6] || '').toUpperCase();
        const letterGrade = /^(A\+|A|B\+|B|C\+|C|D\+|D|F)$/.test(letterRaw)
          ? letterRaw
          : null;

        if (score4 === null && letterGrade && Object.hasOwn(LETTER_TO_4, letterGrade)) {
          score4 = LETTER_TO_4[letterGrade];
        }

        if (!courseCode || !courseName) continue;

        const dedupKey = `${currentSemester}|${courseCode}`;
        if (seenKeys.has(dedupKey)) continue;
        seenKeys.add(dedupKey);

        let status = 'IN_PROGRESS';
        if (letterGrade === 'F') status = 'FAILED';
        else if (letterGrade || score10 !== null) status = 'COMPLETED';

        results.push({
          courseCode: courseCode.slice(0, 20),
          courseName: courseName.slice(0, 120),
          credits,
          semester: currentSemester,
          isCurrentTerm: currentSemester.includes('2026-2027'),
          attendanceScore: null,
          midtermScore: null,
          finalScore: null,
          score10,
          score4,
          letterGrade,
          status,
        });
      }
    }

    return results;
  });
}

async function parseExamTablesFromPage(page) {
  return page.evaluate(() => {
    const results = [];
    const seen = new Set();
    const tables = Array.from(document.querySelectorAll('table'));

    for (const table of tables) {
      const rows = Array.from(table.querySelectorAll('tr'));
      for (const tr of rows) {
        const cells = Array.from(tr.querySelectorAll('td')).map((td) =>
          td.innerText.replace(/\s+/g, ' ').trim()
        );
        if (cells.length < 7) continue;

        const firstCol = cells[0];
        if (!firstCol.includes('-')) continue;
        const dashIdx = firstCol.indexOf('-');
        const courseCode = firstCol.slice(0, dashIdx).trim();
        const courseName = firstCol.slice(dashIdx + 1).trim();
        if (!courseCode || !courseName) continue;

        const dateMatch = (cells[2] || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (!dateMatch) continue;
        const examDateIso = `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}T00:00:00.000Z`;

        const rawTime = (cells[3] || '').trim().toLowerCase().replace('h', ':');
        const startTime = /^\d{1,2}:\d{2}$/.test(rawTime)
          ? rawTime.padStart(5, '0')
          : '07:30';

        const room = cells[4] || 'QNU';
        const location = cells[5] || '';
        const examFormat = cells[6] || 'Tự luận';
        const examPeriod = cells[7] || '';
        const extraNote = cells[8] || '';
        const noteParts = [cells[1], examPeriod, location, extraNote].filter(Boolean);

        const dedupKey = `${courseCode}|${examDateIso}|${startTime}`;
        if (seen.has(dedupKey)) continue;
        seen.add(dedupKey);

        results.push({
          courseCode: courseCode.slice(0, 20),
          courseName: courseName.slice(0, 120),
          examDate: examDateIso,
          startTime,
          room: room.slice(0, 60),
          examFormat: examFormat.slice(0, 40),
          seatNumber: null,
          note: noteParts.join(' • ').slice(0, 200) || null,
        });
      }
    }

    return results;
  });
}

/**
 * Dùng Playwright đăng nhập Cổng thông tin QNU để thu thập TKB và điểm.
 * Không lưu mật khẩu cổng trường vào DB.
 */
async function crawlQnuPortalWithPlaywright({ portalUsername, portalPassword, portalUrl }) {
  const loginUrl = (portalUrl && portalUrl.trim()) || DEFAULT_QNU_PORTAL_URL;
  const origin = new URL(loginUrl).origin;
  const schedulesUrl = `${origin}/student/schedules`;
  const marksUrl = `${origin}/student/marks`;
  const examUrl = `${origin}/student/exam`;
  let browser = null;

  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    page.setDefaultTimeout(15000);

    await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[type="password"]', { timeout: 12000 }).catch(() => { });

    const userInput = page
      .locator('input[name*="user" i], input[name*="taiKhoan" i], input[type="text"], input:not([type="password"]):not([type="hidden"]):not([type="checkbox"])')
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
        page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 15000 }).catch(() => { }),
        submitBtn.click(),
      ]);
    }

    await page.waitForLoadState('networkidle').catch(() => { });
    await page.waitForTimeout(1500);
    const pageText = await page.locator('body').innerText();
    if (/sai tài khoản|sai mật khẩu|không hợp lệ|đăng nhập thất bại/i.test(pageText)) {
      throw createHttpError(401, 'Tên đăng nhập hoặc mật khẩu cổng QNU không chính xác.');
    }
    if (page.url().includes('/login')) {
      throw new Error(
        'Đăng nhập cổng QNU chưa chuyển trang (vẫn ở /login). Vui lòng kiểm tra lại MSSV/mật khẩu.'
      );
    }

    // 1. Thu thập Thời khóa biểu tại /student/schedules (ưu tiên tab "THỜI KHÓA BIỂU THEO LỚP HỌC PHẦN" để lấy đủ các tuần + phòng học)
    const scheduleNav = page.locator('a[href*="/student/schedules"], a:has-text("Thời khóa biểu")').first();
    if ((await scheduleNav.count()) > 0) {
      await scheduleNav.click().catch(() => { });
    } else {
      await page.goto(schedulesUrl, { waitUntil: 'domcontentloaded' });
    }
    await page.waitForSelector('table tbody tr', { timeout: 12000 }).catch(() => { });
    await page.waitForTimeout(1200);

    const classTab = page
      .locator('button:has-text("THỜI KHÓA BIỂU THEO LỚP HỌC PHẦN"), [role="tab"]:has-text("THỜI KHÓA BIỂU THEO LỚP HỌC PHẦN")')
      .first();
    if ((await classTab.count()) > 0) {
      await classTab.click().catch(() => { });
      await page.waitForTimeout(1200);
    }

    let scheduleItems = await parseCourseClassScheduleTable(page);

    if (scheduleItems.length === 0) {
      const studentTab = page
        .locator('button:has-text("THỜI KHÓA BIỂU SINH VIÊN"), [role="tab"]:has-text("THỜI KHÓA BIỂU SINH VIÊN")')
        .first();
      if ((await studentTab.count()) > 0) {
        await studentTab.click().catch(() => { });
        await page.waitForTimeout(1000);
      }
      scheduleItems = (await parseScheduleTablesFromPage(page)).map((it) => ({
        weekLabel: 'Tuần hiện tại',
        ...it,
      }));
    }

    // 2. Thu thập Bảng điểm tại /student/marks
    const marksNav = page.locator('a[href*="/student/marks"], a:has-text("Xem điểm")').first();
    if ((await marksNav.count()) > 0) {
      await marksNav.click().catch(() => { });
    } else {
      await page.goto(marksUrl, { waitUntil: 'domcontentloaded' });
    }
    await page.waitForFunction(
      () => document.body.innerText.includes('Mã học phần') || document.body.innerText.includes('Năm học:'),
      { timeout: 12000 }
    ).catch(() => { });
    await page.waitForTimeout(1000);
    const gradeRecords = await parseMarksTablesFromPage(page);

    // 3. Thu thập Lịch thi tại /student/exam
    const examNav = page.locator('a[href*="/student/exam"], a:has-text("Lịch thi")').first();
    if ((await examNav.count()) > 0) {
      await examNav.click().catch(() => { });
    } else {
      await page.goto(examUrl, { waitUntil: 'domcontentloaded' });
    }
    await page.waitForSelector('table tbody tr', { timeout: 12000 }).catch(() => { });
    await page.waitForTimeout(1200);
    const examSchedules = await parseExamTablesFromPage(page);

    if (scheduleItems.length === 0 && gradeRecords.length === 0 && examSchedules.length === 0) {
      const tableCount = await page.locator('table').count();
      throw new Error(
        `Không đọc được dữ liệu bảng tại ${page.url()} (số bảng HTML: ${tableCount}).`
      );
    }

    return {
      scrapedRowCount: scheduleItems.length + gradeRecords.length + examSchedules.length,
      scheduleItems,
      gradeRecords,
      examSchedules,
    };
  } finally {
    if (browser) {
      await browser.close().catch(() => { });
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
    examSchedules: [],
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
        examSchedules: crawled.examSchedules || [],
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
    if (!useDemoFallback) {
      if (syncData.scheduleItems.length > 0) {
        await tx.scheduleItem.deleteMany({ where: { userId: uid } });
      }
      if (syncData.gradeRecords.length > 0) {
        await tx.academicRecord.deleteMany({ where: { userId: uid } });
      }
      if (syncData.examSchedules.length > 0) {
        await tx.examSchedule.deleteMany({ where: { userId: uid } });
      }
    }

    if (!useDemoFallback && syncData.scheduleItems.length > 0) {
      await tx.scheduleItem.createMany({
        data: syncData.scheduleItems.map((item) => ({ userId: uid, ...item })),
      });
    } else {
      for (const item of syncData.scheduleItems) {
        const exists = await tx.scheduleItem.findFirst({
          where: {
            userId: uid,
            weekLabel: item.weekLabel || null,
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
      } else if (rec.score10 !== null || rec.letterGrade !== null) {
        await tx.academicRecord.update({
          where: { id: exists.id },
          data: {
            credits: rec.credits,
            score10: rec.score10,
            score4: rec.score4,
            letterGrade: rec.letterGrade,
            status: rec.status,
          },
        });
      }
    }

    for (const exam of syncData.examSchedules) {
      await tx.examSchedule.create({
        data: {
          userId: uid,
          courseCode: exam.courseCode,
          courseName: exam.courseName,
          examDate: new Date(exam.examDate),
          startTime: exam.startTime,
          room: exam.room,
          examFormat: exam.examFormat,
          seatNumber: exam.seatNumber,
          note: exam.note,
        },
      });
    }

    await tx.syncLog.create({
      data: {
        userId: uid,
        source: 'QNU_PORTAL',
        status: 'SUCCESS',
        summary: `Đồng bộ ${syncData.scheduleItems.length} môn TKB, ${syncData.gradeRecords.length} học phần điểm và ${syncData.examSchedules.length} lịch thi (${syncData.modeLabel}).`,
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

async function exchangeClassroomRefreshToken(refreshToken) {
  const clientId = process.env.GOOGLE_CLASSROOM_CLIENT_ID || process.env.GOOGLE_CLIENT_ID;
  const clientSecret =
    process.env.GOOGLE_CLASSROOM_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw createHttpError(
      500,
      'Thiếu GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET trong server/.env để đổi Refresh Token.'
    );
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw createHttpError(
      401,
      data?.error_description ||
        'Không thể đổi Refresh Token sang Access Token. Hãy kiểm tra lại GOOGLE_CLASSROOM_REFRESH_TOKEN.'
    );
  }

  return data.access_token;
}

async function syncGoogleClassroom(
  userId,
  { googleAccessToken, useDemoFallback = false }
) {
  const uid = Number(userId);
  const inputToken = typeof googleAccessToken === 'string' ? googleAccessToken.trim() : '';
  const envRefreshToken = (process.env.GOOGLE_CLASSROOM_REFRESH_TOKEN || '').trim();

  if (!useDemoFallback && !inputToken && !envRefreshToken) {
    throw createHttpError(
      400,
      'Vui lòng dán Token hoặc cấu hình GOOGLE_CLASSROOM_REFRESH_TOKEN trong server/.env.'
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
    let resolvedAccessToken = inputToken;
    if (!resolvedAccessToken && envRefreshToken) {
      resolvedAccessToken = await exchangeClassroomRefreshToken(envRefreshToken);
    } else if (resolvedAccessToken.startsWith('1//')) {
      resolvedAccessToken = await exchangeClassroomRefreshToken(resolvedAccessToken);
    }
    items = await fetchGoogleClassroomAssignments(resolvedAccessToken);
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
