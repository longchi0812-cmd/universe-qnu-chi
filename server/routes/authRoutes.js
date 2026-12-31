const express = require('express');
const { registerStudent } = require('../services/authService');

const router = express.Router();

router.post('/register', async (req, res) => {
  try {
    const { studentId, password, email, fullName, major } = req.body || {};
    const user = await registerStudent({ studentId, password, email, fullName, major });

    return res.status(201).json({
      message: 'Đăng ký tài khoản thành công! Bạn đã được cấp sẵn 250 xu UC khởi tạo.',
      user,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    if (error.code === 'P2002') {
      return res.status(409).json({ message: 'Mã sinh viên hoặc email đã tồn tại.' });
    }
    console.error('Register error:', error);
    return res.status(500).json({ message: 'Đã xảy ra lỗi hệ thống khi đăng ký tài khoản.' });
  }
});

module.exports = router;
