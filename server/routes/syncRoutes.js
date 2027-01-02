const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  getSyncOverview,
  syncQnuPortal,
  syncGoogleClassroom,
  runDailyRemindersForUser,
} = require('../services/syncService');

const router = express.Router();

router.get('/overview', requireAuth, async (req, res) => {
  try {
    const data = await getSyncOverview(req.user.sub);
    return res.status(200).json(data);
  } catch (error) {
    console.error('Get sync overview error:', error);
    return res.status(500).json({ message: 'Không thể tải dữ liệu đồng bộ.' });
  }
});

router.post('/qnu-portal', requireAuth, async (req, res) => {
  try {
    const data = await syncQnuPortal(req.user.sub, req.body || {});
    return res.status(200).json({
      message: 'Đồng bộ TKB và bảng điểm từ cổng QNU thành công!',
      ...data,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Sync QNU portal error:', error);
    return res.status(500).json({ message: 'Không thể đồng bộ cổng QNU.' });
  }
});

router.post('/classroom', requireAuth, async (req, res) => {
  try {
    const data = await syncGoogleClassroom(req.user.sub, req.body || {});
    return res.status(200).json({
      message: 'Đồng bộ bài tập Google Classroom thành công!',
      ...data,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Sync Google Classroom error:', error);
    return res.status(500).json({ message: 'Không thể đồng bộ Google Classroom.' });
  }
});

router.post('/run-reminders', requireAuth, async (req, res) => {
  try {
    const { summaryBody } = await runDailyRemindersForUser(
      req.user.sub,
      'Chạy thủ công'
    );
    const overview = await getSyncOverview(req.user.sub);
    return res.status(200).json({
      message: `Đã gửi thông báo nhắc lịch: ${summaryBody}`,
      ...overview,
    });
  } catch (error) {
    console.error('Run reminders error:', error);
    return res.status(500).json({ message: 'Không thể chạy tác vụ nhắc lịch.' });
  }
});

module.exports = router;
