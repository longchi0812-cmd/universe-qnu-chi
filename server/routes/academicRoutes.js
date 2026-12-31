const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  getAcademicDashboard,
  seedQnuAcademicData,
} = require('../services/academicService');

const router = express.Router();

router.get('/dashboard', requireAuth, async (req, res) => {
  try {
    const dashboard = await getAcademicDashboard(req.user.sub);
    return res.status(200).json(dashboard);
  } catch (error) {
    console.error('Academic dashboard error:', error);
    return res.status(500).json({ message: 'Không thể tải dữ liệu tổng quan học vụ.' });
  }
});

router.post('/seed-qnu', requireAuth, async (req, res) => {
  try {
    const dashboard = await seedQnuAcademicData(req.user.sub);
    return res.status(201).json({
      message: 'Đã nạp dữ liệu học vụ mẫu QNU thành công.',
      ...dashboard,
    });
  } catch (error) {
    console.error('Seed QNU academic data error:', error);
    return res.status(500).json({ message: 'Không thể nạp dữ liệu mẫu QNU.' });
  }
});

module.exports = router;
