const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { getConductHistory, seedSampleConduct } = require('../services/conductService');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const academicYear = typeof req.query.academicYear === 'string' ? req.query.academicYear : '';
    const semester = typeof req.query.semester === 'string' ? req.query.semester : '';
    const data = await getConductHistory(req.user.sub, { academicYear, semester });
    return res.status(200).json(data);
  } catch (error) {
    console.error('Get conduct history error:', error);
    return res.status(500).json({ message: 'Không thể tải lịch sử điểm rèn luyện.' });
  }
});

router.post('/seed-sample', requireAuth, async (req, res) => {
  try {
    const data = await seedSampleConduct(req.user.sub);
    return res.status(201).json({
      message: 'Đã nạp dữ liệu điểm rèn luyện mẫu.',
      ...data,
    });
  } catch (error) {
    console.error('Seed conduct sample error:', error);
    return res.status(500).json({ message: 'Không thể nạp dữ liệu điểm rèn luyện mẫu.' });
  }
});

module.exports = router;
