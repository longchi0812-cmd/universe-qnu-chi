const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const multer = require('multer');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  listMarketOverview,
  createMarketDocument,
  purchaseMarketDocument,
  confirmOrderHandover,
} = require('../services/marketService');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'uploads', 'market');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    cb(null, `market-${req.user.sub}-${Date.now()}.pdf`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new Error('Chợ tài liệu chỉ hỗ trợ tệp định dạng PDF.'));
    }
    return cb(null, true);
  },
});

router.get('/documents', requireAuth, async (req, res) => {
  try {
    const type = typeof req.query.type === 'string' ? req.query.type : 'ALL';
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const data = await listMarketOverview(req.user.sub, { type, search });
    return res.status(200).json(data);
  } catch (error) {
    console.error('List market documents error:', error);
    return res.status(500).json({ message: 'Không thể tải dữ liệu chợ tài liệu.' });
  }
});

router.post('/documents', requireAuth, (req, res) => {
  upload.single('pdfFile')(req, res, async (uploadErr) => {
    if (uploadErr) {
      const msg =
        uploadErr.code === 'LIMIT_FILE_SIZE'
          ? 'Tệp PDF tối đa 15MB.'
          : uploadErr.message || 'Không thể tải tệp PDF lên.';
      return res.status(400).json({ message: msg });
    }

    try {
      const document = await createMarketDocument(req.user.sub, {
        type: req.body?.type,
        title: req.body?.title,
        courseCode: req.body?.courseCode,
        description: req.body?.description,
        priceUc: req.body?.priceUc,
        filePath: req.file?.path,
        filename: req.file?.filename,
      });
      return res.status(201).json({
        message: 'Đăng tin lên chợ tài liệu thành công!',
        document,
      });
    } catch (error) {
      if (error.status) {
        return res.status(error.status).json({ message: error.message });
      }
      console.error('Create market document error:', error);
      return res.status(500).json({ message: 'Không thể đăng tin chợ tài liệu.' });
    }
  });
});

router.post('/documents/:id/purchase', requireAuth, async (req, res) => {
  try {
    await purchaseMarketDocument(req.user.sub, req.params.id);
    const overview = await listMarketOverview(req.user.sub);
    return res.status(201).json({
      message: 'Đã đặt mua tài liệu bằng ví UC! Vui lòng xác nhận bàn giao 2 phía để hoàn tất.',
      ...overview,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Purchase market document error:', error);
    return res.status(500).json({ message: 'Không thể mua tài liệu.' });
  }
});

router.post('/orders/:orderId/confirm', requireAuth, async (req, res) => {
  try {
    const { completed } = await confirmOrderHandover(req.user.sub, req.params.orderId);
    const overview = await listMarketOverview(req.user.sub);
    return res.status(200).json({
      message: completed
        ? 'Cả 2 phía đã xác nhận bàn giao! Giao dịch hoàn tất và đã giải ngân UC cho người bán.'
        : 'Đã ghi nhận xác nhận bàn giao từ phía bạn. Đang chờ phía còn lại xác nhận.',
      ...overview,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Confirm handover error:', error);
    return res.status(500).json({ message: 'Không thể xác nhận bàn giao.' });
  }
});

module.exports = router;
