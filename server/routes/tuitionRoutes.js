const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { getTuitionOverview, payTuitionWithUc } = require('../services/tuitionService');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const overview = await getTuitionOverview(req.user.sub);
    return res.status(200).json(overview);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Get tuition overview error:', error);
    return res.status(500).json({ message: 'Không thể tải thông tin học phí.' });
  }
});

router.post('/pay', requireAuth, async (req, res) => {
  try {
    const { invoiceId, ucAmount } = req.body || {};
    const overview = await payTuitionWithUc(req.user.sub, { invoiceId, ucAmount });
    return res.status(200).json({
      message: 'Thanh toán học phí bằng ví UC thành công!',
      ...overview,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Pay tuition error:', error);
    return res.status(500).json({ message: 'Đã xảy ra lỗi khi thanh toán học phí.' });
  }
});

module.exports = router;
