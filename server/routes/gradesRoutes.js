const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { getGradesReport, seedSampleGrades } = require('../services/gradesService');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const semester = typeof req.query.semester === 'string' ? req.query.semester : '';
    const report = await getGradesReport(req.user.sub, semester);
    return res.status(200).json(report);
  } catch (error) {
    console.error('Get grades report error:', error);
    return res.status(500).json({ message: 'Không thể tải dữ liệu bảng điểm.' });
  }
});

router.post('/seed-sample', requireAuth, async (req, res) => {
  try {
    const report = await seedSampleGrades(req.user.sub);
    return res.status(201).json({
      message: 'Đã nạp dữ liệu bảng điểm thành phần và mẫu cảnh báo nợ môn.',
      ...report,
    });
  } catch (error) {
    console.error('Seed sample grades error:', error);
    return res.status(500).json({ message: 'Không thể nạp dữ liệu bảng điểm mẫu.' });
  }
});

module.exports = router;
