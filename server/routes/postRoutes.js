const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const multer = require('multer');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  listFeedPosts,
  createPost,
  togglePostReaction,
  addComment,
  toggleCommentLike,
  hidePostForUser,
  reportPost,
  deletePost,
} = require('../services/postService');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'uploads', 'posts');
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
    cb(null, `post-${req.user.sub}-${Date.now()}${ext}`);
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

router.get('/', requireAuth, async (req, res) => {
  try {
    const posts = await listFeedPosts(req.user.sub);
    return res.status(200).json({ posts });
  } catch (error) {
    console.error('List feed posts error:', error);
    return res.status(500).json({ message: 'Không thể tải bảng tin.' });
  }
});

router.post('/', requireAuth, (req, res) => {
  upload.single('image')(req, res, async (uploadErr) => {
    if (uploadErr) {
      const msg =
        uploadErr.code === 'LIMIT_FILE_SIZE'
          ? 'Ảnh đính kèm tối đa 5MB.'
          : uploadErr.message || 'Không thể tải ảnh lên.';
      return res.status(400).json({ message: msg });
    }

    try {
      const imageUrl = req.file ? `/uploads/posts/${req.file.filename}` : null;
      const post = await createPost(req.user.sub, {
        content: req.body?.content || '',
        imageUrl,
      });
      return res.status(201).json({
        message: 'Đăng bài viết thành công!',
        post,
      });
    } catch (error) {
      if (error.status) {
        return res.status(error.status).json({ message: error.message });
      }
      console.error('Create post error:', error);
      return res.status(500).json({ message: 'Không thể đăng bài viết.' });
    }
  });
});

router.post('/:id/react', requireAuth, async (req, res) => {
  try {
    const result = await togglePostReaction(req.user.sub, req.params.id, req.body?.type);
    return res.status(200).json(result);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('React post error:', error);
    return res.status(500).json({ message: 'Không thể thả cảm xúc.' });
  }
});

router.post('/:id/comments', requireAuth, async (req, res) => {
  try {
    const result = await addComment(req.user.sub, req.params.id, req.body || {});
    return res.status(201).json({
      message: 'Đã đăng bình luận.',
      ...result,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Add comment error:', error);
    return res.status(500).json({ message: 'Không thể đăng bình luận.' });
  }
});

router.post('/comments/:commentId/like', requireAuth, async (req, res) => {
  try {
    const result = await toggleCommentLike(req.user.sub, req.params.commentId);
    return res.status(200).json(result);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Like comment error:', error);
    return res.status(500).json({ message: 'Không thể thích bình luận.' });
  }
});

router.post('/:id/hide', requireAuth, async (req, res) => {
  try {
    await hidePostForUser(req.user.sub, req.params.id);
    return res.status(200).json({ message: 'Đã ẩn bài viết khỏi bảng tin của bạn.' });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Hide post error:', error);
    return res.status(500).json({ message: 'Không thể ẩn bài viết.' });
  }
});

router.post('/:id/report', requireAuth, async (req, res) => {
  try {
    await reportPost(req.user.sub, req.params.id, req.body?.reason);
    return res.status(201).json({ message: 'Đã gửi báo cáo vi phạm cho quản trị viên.' });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Report post error:', error);
    return res.status(500).json({ message: 'Không thể gửi báo cáo vi phạm.' });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    await deletePost(req.user.sub, req.user.role, req.params.id);
    return res.status(200).json({ message: 'Đã xóa bài viết.' });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Delete post error:', error);
    return res.status(500).json({ message: 'Không thể xóa bài viết.' });
  }
});

module.exports = router;
