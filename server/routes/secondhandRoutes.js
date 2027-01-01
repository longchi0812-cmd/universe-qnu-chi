const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const multer = require('multer');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  listSecondhandOverview,
  createSecondhandItem,
  buySecondhandItem,
  createTradeProposal,
  respondToTradeProposal,
} = require('../services/secondhandService');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'uploads', 'secondhand');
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
    cb(null, `item-${req.user.sub}-${Date.now()}${ext}`);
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

router.get('/items', requireAuth, async (req, res) => {
  try {
    const type = typeof req.query.type === 'string' ? req.query.type : 'ALL';
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const data = await listSecondhandOverview(req.user.sub, { type, search });
    return res.status(200).json(data);
  } catch (error) {
    console.error('List secondhand items error:', error);
    return res.status(500).json({ message: 'Không thể tải danh sách chợ đồ cũ.' });
  }
});

router.post('/items', requireAuth, (req, res) => {
  upload.single('image')(req, res, async (uploadErr) => {
    if (uploadErr) {
      const msg =
        uploadErr.code === 'LIMIT_FILE_SIZE'
          ? 'Ảnh vật phẩm tối đa 5MB.'
          : uploadErr.message || 'Không thể tải ảnh lên.';
      return res.status(400).json({ message: msg });
    }

    try {
      const imageUrl = req.file ? `/uploads/secondhand/${req.file.filename}` : null;
      await createSecondhandItem(req.user.sub, {
        ...(req.body || {}),
        imageUrl,
      });
      const overview = await listSecondhandOverview(req.user.sub);
      return res.status(201).json({
        message: 'Đăng vật phẩm lên chợ đồ cũ thành công!',
        ...overview,
      });
    } catch (error) {
      if (error.status) {
        return res.status(error.status).json({ message: error.message });
      }
      console.error('Create secondhand item error:', error);
      return res.status(500).json({ message: 'Không thể đăng vật phẩm.' });
    }
  });
});

router.post('/items/:id/buy', requireAuth, async (req, res) => {
  try {
    const item = await buySecondhandItem(req.user.sub, req.params.id);
    const overview = await listSecondhandOverview(req.user.sub);
    return res.status(200).json({
      message: `Mua thành công "${item.title}" bằng ${item.priceUc} UC!`,
      ...overview,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Buy secondhand item error:', error);
    return res.status(500).json({ message: 'Không thể mua vật phẩm.' });
  }
});

router.post('/items/:id/proposals', requireAuth, async (req, res) => {
  try {
    await createTradeProposal(req.user.sub, req.params.id, req.body || {});
    const overview = await listSecondhandOverview(req.user.sub);
    return res.status(201).json({
      message: 'Đã gửi đề xuất trao đổi cho chủ vật phẩm!',
      ...overview,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Create trade proposal error:', error);
    return res.status(500).json({ message: 'Không thể gửi đề xuất trao đổi.' });
  }
});

router.post('/proposals/:proposalId/respond', requireAuth, async (req, res) => {
  try {
    const message = await respondToTradeProposal(
      req.user.sub,
      req.params.proposalId,
      req.body?.action
    );
    const overview = await listSecondhandOverview(req.user.sub);
    return res.status(200).json({ message, ...overview });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Respond trade proposal error:', error);
    return res.status(500).json({ message: 'Không thể phản hồi đề xuất trao đổi.' });
  }
});

module.exports = router;
