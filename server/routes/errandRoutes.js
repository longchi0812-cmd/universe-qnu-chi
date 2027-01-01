const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  listErrandsOverview,
  createErrandOrder,
  acceptErrandOrder,
  requestCancelErrand,
  resolveCancelErrand,
  completeErrandOrder,
} = require('../services/errandService');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const filter = typeof req.query.filter === 'string' ? req.query.filter : 'ALL';
    const data = await listErrandsOverview(req.user.sub, filter);
    return res.status(200).json(data);
  } catch (error) {
    console.error('List errands error:', error);
    return res.status(500).json({ message: 'Không thể tải danh sách nhờ đi hộ.' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    await createErrandOrder(req.user.sub, req.body || {});
    const data = await listErrandsOverview(req.user.sub, 'ALL');
    return res.status(201).json({
      message: 'Đã đăng yêu cầu nhờ đi hộ và tạm khóa xu UC thành công!',
      ...data,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Create errand error:', error);
    return res.status(500).json({ message: 'Không thể tạo yêu cầu nhờ đi hộ.' });
  }
});

router.post('/:id/accept', requireAuth, async (req, res) => {
  try {
    await acceptErrandOrder(req.user.sub, req.params.id);
    const data = await listErrandsOverview(req.user.sub, 'ALL');
    return res.status(200).json({
      message: 'Nhận đơn thành công! Hãy liên hệ người đăng và thực hiện giao hàng.',
      ...data,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Accept errand error:', error);
    return res.status(500).json({ message: 'Không thể nhận đơn.' });
  }
});

router.post('/:id/request-cancel', requireAuth, async (req, res) => {
  try {
    const message = await requestCancelErrand(
      req.user.sub,
      req.params.id,
      req.body?.reason
    );
    const data = await listErrandsOverview(req.user.sub, 'ALL');
    return res.status(200).json({ message, ...data });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Request cancel errand error:', error);
    return res.status(500).json({ message: 'Không thể gửi yêu cầu hủy đơn.' });
  }
});

router.post('/:id/resolve-cancel', requireAuth, async (req, res) => {
  try {
    const message = await resolveCancelErrand(
      req.user.sub,
      req.params.id,
      Boolean(req.body?.approve)
    );
    const data = await listErrandsOverview(req.user.sub, 'ALL');
    return res.status(200).json({ message, ...data });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Resolve cancel errand error:', error);
    return res.status(500).json({ message: 'Không thể xử lý yêu cầu hủy đơn.' });
  }
});

router.post('/:id/complete', requireAuth, async (req, res) => {
  try {
    await completeErrandOrder(req.user.sub, req.params.id);
    const data = await listErrandsOverview(req.user.sub, 'ALL');
    return res.status(200).json({
      message: 'Đã xác nhận giao hàng và giải ngân xu UC cho runner!',
      ...data,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Complete errand error:', error);
    return res.status(500).json({ message: 'Không thể hoàn tất đơn hàng.' });
  }
});

module.exports = router;
