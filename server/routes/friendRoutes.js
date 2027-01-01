const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  searchStudents,
  getFriendsOverview,
  sendFriendRequest,
  respondToFriendRequest,
  removeFriendOrCancel,
} = require('../services/friendService');

const router = express.Router();

router.get('/search', requireAuth, async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const students = await searchStudents(req.user.sub, q);
    return res.status(200).json({ students });
  } catch (error) {
    console.error('Search students error:', error);
    return res.status(500).json({ message: 'Không thể tìm kiếm sinh viên.' });
  }
});

router.get('/', requireAuth, async (req, res) => {
  try {
    const data = await getFriendsOverview(req.user.sub);
    return res.status(200).json(data);
  } catch (error) {
    console.error('Get friends overview error:', error);
    return res.status(500).json({ message: 'Không thể tải danh sách bạn bè.' });
  }
});

router.post('/request', requireAuth, async (req, res) => {
  try {
    const result = await sendFriendRequest(req.user.sub, req.body?.targetUserId);
    const overview = await getFriendsOverview(req.user.sub);
    return res.status(201).json({
      message: result.autoAccepted
        ? 'Hai bạn đã trở thành bạn bè!'
        : 'Đã gửi lời mời kết bạn.',
      ...overview,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Send friend request error:', error);
    return res.status(500).json({ message: 'Không thể gửi lời mời kết bạn.' });
  }
});

router.post('/requests/:id/respond', requireAuth, async (req, res) => {
  try {
    const message = await respondToFriendRequest(
      req.user.sub,
      req.params.id,
      req.body?.action
    );
    const overview = await getFriendsOverview(req.user.sub);
    return res.status(200).json({ message, ...overview });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Respond friend request error:', error);
    return res.status(500).json({ message: 'Không thể phản hồi lời mời kết bạn.' });
  }
});

router.delete('/:friendUserId', requireAuth, async (req, res) => {
  try {
    await removeFriendOrCancel(req.user.sub, req.params.friendUserId);
    const overview = await getFriendsOverview(req.user.sub);
    return res.status(200).json({
      message: 'Đã cập nhật quan hệ bạn bè.',
      ...overview,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Remove friend error:', error);
    return res.status(500).json({ message: 'Không thể hủy kết bạn.' });
  }
});

module.exports = router;
