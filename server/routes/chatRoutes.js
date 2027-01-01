const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const multer = require('multer');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  listConversations,
  getMessagesWithPartner,
  sendDirectMessage,
  toggleMessageReaction,
  markConversationRead,
  listNotifications,
  markAllNotificationsRead,
} = require('../services/chatService');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'uploads', 'chat');
fs.mkdirSync(uploadDir, { recursive: true });

const ALLOWED_MIME_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = ALLOWED_MIME_TYPES[file.mimetype] || '.jpg';
    cb(null, `chat-${req.user.sub}-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES[file.mimetype]) {
      return cb(new Error('Chỉ hỗ trợ định dạng ảnh JPG, PNG hoặc WebP.'));
    }
    return cb(null, true);
  },
});

router.get('/conversations', requireAuth, async (req, res) => {
  try {
    const conversations = await listConversations(req.user.sub);
    return res.status(200).json({ conversations });
  } catch (error) {
    console.error('List conversations error:', error);
    return res.status(500).json({ message: 'Không thể tải danh sách hội thoại.' });
  }
});

router.get('/messages/:partnerId', requireAuth, async (req, res) => {
  try {
    const data = await getMessagesWithPartner(req.user.sub, req.params.partnerId);
    return res.status(200).json(data);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Get messages error:', error);
    return res.status(500).json({ message: 'Không thể tải lịch sử tin nhắn.' });
  }
});

router.post('/messages', requireAuth, (req, res) => {
  upload.single('image')(req, res, async (uploadErr) => {
    if (uploadErr) {
      const msg =
        uploadErr.code === 'LIMIT_FILE_SIZE'
          ? 'Ảnh đính kèm tối đa 5MB.'
          : uploadErr.message || 'Không thể tải ảnh lên.';
      return res.status(400).json({ message: msg });
    }

    try {
      const imageUrl = req.file ? `/uploads/chat/${req.file.filename}` : null;
      const message = await sendDirectMessage(req.user.sub, {
        receiverId: req.body?.receiverId,
        content: req.body?.content || '',
        imageUrl,
        marketContext: req.body?.marketContext || null,
      });
      return res.status(201).json({ message });
    } catch (error) {
      if (error.status) {
        return res.status(error.status).json({ message: error.message });
      }
      console.error('Send message error:', error);
      return res.status(500).json({ message: 'Không thể gửi tin nhắn.' });
    }
  });
});

router.post('/messages/:id/react', requireAuth, async (req, res) => {
  try {
    const message = await toggleMessageReaction(
      req.user.sub,
      req.params.id,
      req.body?.type
    );
    return res.status(200).json({ message });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('React message error:', error);
    return res.status(500).json({ message: 'Không thể thả cảm xúc tin nhắn.' });
  }
});

router.post('/messages/:partnerId/read', requireAuth, async (req, res) => {
  try {
    await markConversationRead(req.user.sub, req.params.partnerId);
    return res.status(200).json({ message: 'Đã đánh dấu đã đọc.' });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Mark read error:', error);
    return res.status(500).json({ message: 'Không thể đánh dấu đã đọc.' });
  }
});

router.get('/notifications', requireAuth, async (req, res) => {
  try {
    const data = await listNotifications(req.user.sub);
    return res.status(200).json(data);
  } catch (error) {
    console.error('List notifications error:', error);
    return res.status(500).json({ message: 'Không thể tải thông báo.' });
  }
});

router.post('/notifications/read-all', requireAuth, async (req, res) => {
  try {
    await markAllNotificationsRead(req.user.sub);
    return res.status(200).json({ message: 'Đã đánh dấu đọc tất cả thông báo.' });
  } catch (error) {
    console.error('Mark all notifications read error:', error);
    return res.status(500).json({ message: 'Không thể cập nhật thông báo.' });
  }
});

module.exports = router;
