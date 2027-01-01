const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  listSharedDocuments,
  createSharedDocument,
  deleteSharedDocument,
} = require('../services/documentService');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const data = await listSharedDocuments(req.user.sub, { search, category });
    return res.status(200).json(data);
  } catch (error) {
    console.error('List shared documents error:', error);
    return res.status(500).json({ message: 'Không thể tải thư viện tài liệu.' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const document = await createSharedDocument(req.user.sub, req.body || {});
    return res.status(201).json({
      message: 'Chia sẻ liên kết tài liệu thành công!',
      document,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Create shared document error:', error);
    return res.status(500).json({ message: 'Không thể đăng tải liên kết tài liệu.' });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    await deleteSharedDocument(req.user.sub, req.user.role, req.params.id);
    return res.status(200).json({ message: 'Đã xóa tài liệu khỏi thư viện.' });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Delete shared document error:', error);
    return res.status(500).json({ message: 'Không thể xóa tài liệu.' });
  }
});

module.exports = router;
