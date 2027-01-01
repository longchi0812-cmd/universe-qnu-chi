const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  listOpenClasses,
  registerForClass,
  dropClassEnrollment,
} = require('../services/enrollmentService');

const router = express.Router();

router.get('/classes', requireAuth, async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const data = await listOpenClasses(req.user.sub, search);
    return res.status(200).json(data);
  } catch (error) {
    console.error('List open classes error:', error);
    return res.status(500).json({ message: 'Không thể tải danh sách lớp học phần.' });
  }
});

router.post('/register', requireAuth, async (req, res) => {
  try {
    const { classId } = req.body || {};
    const courseClass = await registerForClass(req.user.sub, classId);
    const updatedData = await listOpenClasses(req.user.sub, '');
    return res.status(201).json({
      message: `Đăng ký thành công lớp ${courseClass.classCode} (${courseClass.courseName}) và đã đồng bộ vào TKB.`,
      ...updatedData,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Register class error:', error);
    return res.status(500).json({ message: 'Đã xảy ra lỗi khi đăng ký học phần.' });
  }
});

router.delete('/:classId', requireAuth, async (req, res) => {
  try {
    const courseClass = await dropClassEnrollment(req.user.sub, req.params.classId);
    const updatedData = await listOpenClasses(req.user.sub, '');
    return res.status(200).json({
      message: `Đã hủy đăng ký lớp ${courseClass.classCode} và cập nhật lại TKB.`,
      ...updatedData,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Drop class error:', error);
    return res.status(500).json({ message: 'Đã xảy ra lỗi khi hủy đăng ký học phần.' });
  }
});

module.exports = router;
