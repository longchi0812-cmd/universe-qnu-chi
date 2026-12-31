const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  checkInCampus,
  getMyCheckIns,
  listMembers,
  getMemberReviews,
  submitReputationReview,
} = require('../services/reputationService');

const router = express.Router();

router.get('/checkins/me', requireAuth, async (req, res) => {
  try {
    const data = await getMyCheckIns(req.user.sub);
    return res.status(200).json(data);
  } catch (error) {
    console.error('Get checkins error:', error);
    return res.status(500).json({ message: 'Không thể tải lịch sử check-in.' });
  }
});

router.post('/checkin', requireAuth, async (req, res) => {
  try {
    const { latitude, longitude, note } = req.body || {};
    const result = await checkInCampus(req.user.sub, { latitude, longitude, note });
    return res.status(201).json({
      message: `Check-in tại trường thành công (cách tâm trường ${result.distanceMeters}m).`,
      ...result,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Check-in error:', error);
    return res.status(500).json({ message: 'Đã xảy ra lỗi khi check-in GPS.' });
  }
});

router.get('/members', requireAuth, async (req, res) => {
  try {
    const members = await listMembers(req.query.q, req.user.sub);
    return res.status(200).json({ members });
  } catch (error) {
    console.error('List members error:', error);
    return res.status(500).json({ message: 'Không thể tải danh sách thành viên.' });
  }
});

router.get('/members/:id/reviews', requireAuth, async (req, res) => {
  try {
    const data = await getMemberReviews(req.params.id);
    return res.status(200).json(data);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Get member reviews error:', error);
    return res.status(500).json({ message: 'Không thể tải danh sách đánh giá.' });
  }
});

router.post('/reviews', requireAuth, async (req, res) => {
  try {
    const { targetUserId, rating, comment } = req.body || {};
    const result = await submitReputationReview(req.user.sub, {
      targetUserId,
      rating,
      comment,
    });
    return res.status(201).json({
      message: 'Đã lưu đánh giá uy tín thành công.',
      ...result,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Submit review error:', error);
    return res.status(500).json({ message: 'Không thể lưu đánh giá uy tín.' });
  }
});

module.exports = router;
