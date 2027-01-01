const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  listCarpoolOverview,
  createCarpoolRequest,
  submitCarpoolOffer,
  acceptCarpoolOffer,
  completeCarpoolTrip,
} = require('../services/carpoolService');

const router = express.Router();

router.get('/requests', requireAuth, async (req, res) => {
  try {
    const filter = typeof req.query.filter === 'string' ? req.query.filter : 'ALL';
    const data = await listCarpoolOverview(req.user.sub, filter);
    return res.status(200).json(data);
  } catch (error) {
    console.error('List carpool requests error:', error);
    return res.status(500).json({ message: 'Không thể tải danh sách đi chung xe.' });
  }
});

router.post('/requests', requireAuth, async (req, res) => {
  try {
    await createCarpoolRequest(req.user.sub, req.body || {});
    const data = await listCarpoolOverview(req.user.sub, 'ALL');
    return res.status(201).json({
      message: 'Đã đăng yêu cầu đi chung xe thành công!',
      ...data,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Create carpool request error:', error);
    return res.status(500).json({ message: 'Không thể tạo yêu cầu đi chung xe.' });
  }
});

router.post('/requests/:id/offers', requireAuth, async (req, res) => {
  try {
    await submitCarpoolOffer(req.user.sub, req.params.id, req.body || {});
    const data = await listCarpoolOverview(req.user.sub, 'ALL');
    return res.status(201).json({
      message: 'Đã gửi đề xuất giá cho hành khách!',
      ...data,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Submit carpool offer error:', error);
    return res.status(500).json({ message: 'Không thể gửi đề xuất giá.' });
  }
});

router.post('/offers/:offerId/accept', requireAuth, async (req, res) => {
  try {
    await acceptCarpoolOffer(req.user.sub, req.params.offerId);
    const data = await listCarpoolOverview(req.user.sub, 'ALL');
    return res.status(200).json({
      message: 'Đã chọn tài xế và tạm khóa xu UC cho chuyến đi!',
      ...data,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Accept carpool offer error:', error);
    return res.status(500).json({ message: 'Không thể chọn đề xuất tài xế.' });
  }
});

router.post('/requests/:id/complete', requireAuth, async (req, res) => {
  try {
    await completeCarpoolTrip(req.user.sub, req.params.id);
    const data = await listCarpoolOverview(req.user.sub, 'ALL');
    return res.status(200).json({
      message: 'Đã hoàn tất chuyến đi và giải ngân xu UC cho tài xế!',
      ...data,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Complete carpool trip error:', error);
    return res.status(500).json({ message: 'Không thể hoàn tất chuyến đi.' });
  }
});

module.exports = router;
