const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const multer = require('multer');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  getMyProfile,
  getPublicProfile,
  updateMyProfile,
  updateProfileMedia,
} = require('../services/profileService');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'uploads', 'profiles');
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
    const mediaType = req.body?.type === 'cover' ? 'cover' : 'avatar';
    cb(null, `user-${req.user.sub}-${mediaType}-${Date.now()}${ext}`);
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

router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await getMyProfile(req.user.sub);
    return res.status(200).json({ user });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Get profile error:', error);
    return res.status(500).json({ message: 'Không thể tải thông tin hồ sơ.' });
  }
});

router.put('/me', requireAuth, async (req, res) => {
  try {
    const user = await updateMyProfile(req.user.sub, req.body || {});
    return res.status(200).json({
      message: 'Cập nhật hồ sơ thành công.',
      user,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    if (error.code === 'P2002') {
      return res.status(409).json({ message: 'Email đã được sử dụng.' });
    }
    console.error('Update profile error:', error);
    return res.status(500).json({ message: 'Không thể cập nhật hồ sơ.' });
  }
});

router.post('/me/media', requireAuth, (req, res) => {
  upload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      const msg =
        uploadErr.code === 'LIMIT_FILE_SIZE'
          ? 'Kích thước ảnh tối đa là 5MB.'
          : uploadErr.message || 'Lỗi tải ảnh lên.';
      return res.status(400).json({ message: msg });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'Vui lòng chọn tệp ảnh để tải lên.' });
    }

    try {
      const mediaType = req.body?.type === 'cover' ? 'cover' : 'avatar';
      const publicUrl = `/uploads/profiles/${req.file.filename}`;
      const user = await updateProfileMedia(req.user.sub, mediaType, publicUrl);

      return res.status(200).json({
        message:
          mediaType === 'cover'
            ? 'Cập nhật ảnh bìa thành công.'
            : 'Cập nhật ảnh đại diện thành công.',
        user,
      });
    } catch (error) {
      fs.unlink(req.file.path, () => {});
      if (error.status) {
        return res.status(error.status).json({ message: error.message });
      }
      console.error('Upload profile media error:', error);
      return res.status(500).json({ message: 'Không thể lưu ảnh hồ sơ.' });
    }
  });
});

router.get('/:id', requireAuth, async (req, res) => {
  try {
    const user = await getPublicProfile(req.params.id, req.user.sub);
    return res.status(200).json({ user });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Get public profile error:', error);
    return res.status(500).json({ message: 'Không thể tải hồ sơ người dùng.' });
  }
});

module.exports = router;
