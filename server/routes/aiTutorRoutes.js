const express = require('express');
const multer = require('multer');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  listChatSessions,
  getSessionMessages,
  deleteChatSession,
  getChatHistory,
  clearChatHistory,
  sendChatMessage,
} = require('../services/aiTutorService');

const router = express.Router();

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      return cb(new Error('Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.'));
    }
    return cb(null, true);
  },
});

router.get('/sessions', requireAuth, async (req, res) => {
  try {
    const data = await listChatSessions(req.user.sub);
    return res.status(200).json(data);
  } catch (error) {
    console.error('List AI sessions error:', error);
    return res.status(500).json({ message: 'Không thể tải danh sách đoạn chat.' });
  }
});

router.get('/sessions/:id', requireAuth, async (req, res) => {
  try {
    const data = await getSessionMessages(req.user.sub, req.params.id);
    return res.status(200).json(data);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Get AI session messages error:', error);
    return res.status(500).json({ message: 'Không thể tải nội dung đoạn chat.' });
  }
});

router.delete('/sessions/:id', requireAuth, async (req, res) => {
  try {
    const result = await deleteChatSession(req.user.sub, req.params.id);
    return res.status(200).json(result);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Delete AI session error:', error);
    return res.status(500).json({ message: 'Không thể xóa đoạn chat.' });
  }
});

router.get('/history', requireAuth, async (req, res) => {
  try {
    const data = await getChatHistory(req.user.sub);
    return res.status(200).json(data);
  } catch (error) {
    console.error('Get AI history error:', error);
    return res.status(500).json({ message: 'Không thể tải lịch sử Trợ lý AI.' });
  }
});

router.delete('/history', requireAuth, async (req, res) => {
  try {
    const result = await clearChatHistory(req.user.sub);
    return res.status(200).json(result);
  } catch (error) {
    console.error('Clear AI history error:', error);
    return res.status(500).json({ message: 'Không thể xóa lịch sử Trợ lý AI.' });
  }
});

router.post('/chat', requireAuth, (req, res) => {
  upload.single('image')(req, res, async (uploadErr) => {
    if (uploadErr) {
      const msg =
        uploadErr.code === 'LIMIT_FILE_SIZE'
          ? 'Ảnh bài toán không được vượt quá 5MB.'
          : uploadErr.message || 'Lỗi tải ảnh bài toán.';
      return res.status(400).json({ message: msg });
    }

    try {
      const result = await sendChatMessage(req.user.sub, {
        sessionId: req.body?.sessionId,
        prompt: req.body?.prompt,
        imageFile: req.file || null,
      });
      return res.status(201).json(result);
    } catch (error) {
      if (error.status) {
        return res.status(error.status).json({ message: error.message });
      }
      console.error('AI chat error:', error);
      return res.status(500).json({ message: 'Đã xảy ra lỗi khi gọi Trợ lý AI.' });
    }
  });
});

module.exports = router;
