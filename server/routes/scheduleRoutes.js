const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  getScheduleOverview,
  addScheduleItem,
  deleteScheduleItem,
  seedSampleSchedule,
  getExamSchedules,
  addExamSchedule,
  deleteExamSchedule,
} = require('../services/scheduleService');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const data = await getScheduleOverview(req.user.sub);
    return res.status(200).json(data);
  } catch (error) {
    console.error('Get schedule overview error:', error);
    return res.status(500).json({ message: 'Không thể tải thời khóa biểu và lịch thi.' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const item = await addScheduleItem(req.user.sub, req.body || {});
    return res.status(201).json({
      message: 'Đã thêm môn học vào thời khóa biểu.',
      item,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Add schedule item error:', error);
    return res.status(500).json({ message: 'Không thể thêm môn vào thời khóa biểu.' });
  }
});

router.post('/seed', requireAuth, async (req, res) => {
  try {
    const data = await seedSampleSchedule(req.user.sub);
    return res.status(201).json({
      message: 'Đã nạp thời khóa biểu và lịch thi mẫu.',
      ...data,
    });
  } catch (error) {
    console.error('Seed schedule error:', error);
    return res.status(500).json({ message: 'Không thể nạp dữ liệu mẫu.' });
  }
});

router.get('/exams', requireAuth, async (req, res) => {
  try {
    const examSchedules = await getExamSchedules(req.user.sub);
    return res.status(200).json({ examSchedules });
  } catch (error) {
    console.error('Get exams error:', error);
    return res.status(500).json({ message: 'Không thể tải lịch thi cá nhân.' });
  }
});

router.post('/exams', requireAuth, async (req, res) => {
  try {
    const exam = await addExamSchedule(req.user.sub, req.body || {});
    return res.status(201).json({
      message: 'Đã thêm lịch thi cá nhân.',
      exam,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Add exam error:', error);
    return res.status(500).json({ message: 'Không thể thêm lịch thi cá nhân.' });
  }
});

router.delete('/exams/:id', requireAuth, async (req, res) => {
  try {
    await deleteExamSchedule(req.user.sub, req.params.id);
    return res.status(200).json({ message: 'Đã xóa lịch thi.' });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Delete exam error:', error);
    return res.status(500).json({ message: 'Không thể xóa lịch thi.' });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    await deleteScheduleItem(req.user.sub, req.params.id);
    return res.status(200).json({ message: 'Đã xóa môn học khỏi thời khóa biểu.' });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Delete schedule item error:', error);
    return res.status(500).json({ message: 'Không thể xóa môn học khỏi thời khóa biểu.' });
  }
});

module.exports = router;
