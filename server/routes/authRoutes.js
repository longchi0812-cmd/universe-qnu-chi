const express = require('express');
const {
  registerStudent,
  loginWithCredentials,
  getGoogleAuthUrl,
  loginWithGoogleCode,
  getCurrentUser,
  requestPasswordResetOtp,
  verifyResetOtp,
  resetPasswordWithOtp,
} = require('../services/authService');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

function getClientUrl() {
  return process.env.CLIENT_URL || 'http://localhost:5173';
}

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

router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body || {};
    const result = await loginWithCredentials({ identifier, password });

    return res.status(200).json({
      message: 'Đăng nhập thành công.',
      ...result,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Đã xảy ra lỗi hệ thống khi đăng nhập.' });
  }
});

router.get('/google', (req, res) => {
  try {
    const authUrl = getGoogleAuthUrl();
    return res.redirect(authUrl);
  } catch (error) {
    const params = new URLSearchParams({
      error: error.message || 'Không thể khởi tạo đăng nhập Google.',
    });
    return res.redirect(`${getClientUrl()}/?${params.toString()}`);
  }
});

router.get('/google/callback', async (req, res) => {
  const clientUrl = getClientUrl();
  try {
    if (req.query.error) {
      const params = new URLSearchParams({
        error: 'Bạn đã hủy đăng nhập bằng Google.',
      });
      return res.redirect(`${clientUrl}/?${params.toString()}`);
    }

    const { token } = await loginWithGoogleCode(req.query.code);
    const params = new URLSearchParams({ token });
    return res.redirect(`${clientUrl}/?${params.toString()}`);
  } catch (error) {
    console.error('Google OAuth callback error:', error);
    const params = new URLSearchParams({
      error: error.message || 'Đăng nhập bằng Google thất bại.',
    });
    return res.redirect(`${clientUrl}/?${params.toString()}`);
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await getCurrentUser(req.user.sub);
    return res.status(200).json({ user });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Get current user error:', error);
    return res.status(500).json({ message: 'Không thể tải thông tin tài khoản.' });
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body || {};
    const result = await requestPasswordResetOtp(email);
    return res.status(200).json({ message: result.message });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Forgot password error:', error);
    return res.status(500).json({ message: 'Không thể gửi mã OTP lúc này.' });
  }
});

router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body || {};
    const result = await verifyResetOtp({ email, otp });
    return res.status(200).json(result);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Verify OTP error:', error);
    return res.status(500).json({ message: 'Không thể xác minh mã OTP.' });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body || {};
    const result = await resetPasswordWithOtp({ email, otp, newPassword });
    return res.status(200).json(result);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Reset password error:', error);
    return res.status(500).json({ message: 'Không thể đặt lại mật khẩu.' });
  }
});

module.exports = router;
