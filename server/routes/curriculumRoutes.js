const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { getCurriculumProgress } = require('../services/curriculumService');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const requestedMajor = typeof req.query.major === 'string' ? req.query.major : '';
    const data = await getCurriculumProgress(req.user.sub, requestedMajor);
    return res.status(200).json(data);
  } catch (error) {
    console.error('Get curriculum progress error:', error);
    return res.status(500).json({ message: 'Không thể tải chương trình đào tạo và tiến độ.' });
  }
});

module.exports = router;
