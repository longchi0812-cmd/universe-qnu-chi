const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  getQuizOverview,
  createQuizDeck,
  buyQuizDeck,
  getDeckForTaking,
  submitQuizAttempt,
  getAttemptDetail,
} = require('../services/quizService');

const router = express.Router();

router.get('/overview', requireAuth, async (req, res) => {
  try {
    const data = await getQuizOverview(req.user.sub, {
      q: req.query.q,
      subject: req.query.subject,
    });
    return res.status(200).json(data);
  } catch (error) {
    console.error('Quiz overview error:', error);
    return res.status(500).json({ message: 'Không thể tải dữ liệu ngân hàng Quiz.' });
  }
});

router.post('/decks', requireAuth, async (req, res) => {
  try {
    const deck = await createQuizDeck(req.user.sub, req.body || {});
    return res.status(201).json({
      message: 'Tạo bộ câu hỏi trắc nghiệm thành công.',
      deck,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Create quiz deck error:', error);
    return res.status(500).json({ message: 'Không thể tạo bộ câu hỏi.' });
  }
});

router.post('/decks/:id/buy', requireAuth, async (req, res) => {
  try {
    const result = await buyQuizDeck(req.user.sub, req.params.id);
    return res.status(201).json({
      message: `Đã sở hữu bộ đề "${result.deckTitle}".`,
      ...result,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Buy quiz deck error:', error);
    return res.status(500).json({ message: 'Không thể mua bộ đề Quiz.' });
  }
});

router.get('/decks/:id/take', requireAuth, async (req, res) => {
  try {
    const deck = await getDeckForTaking(req.user.sub, req.params.id);
    return res.status(200).json({ deck });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Get quiz for taking error:', error);
    return res.status(500).json({ message: 'Không thể tải đề thi.' });
  }
});

router.post('/decks/:id/submit', requireAuth, async (req, res) => {
  try {
    const result = await submitQuizAttempt(req.user.sub, req.params.id, req.body || {});
    return res.status(201).json({
      message: `Đã nộp bài! Bạn đạt ${result.attempt.score10}/10 điểm (${result.attempt.correctCount}/${result.attempt.totalCount} câu đúng).`,
      ...result,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Submit quiz attempt error:', error);
    return res.status(500).json({ message: 'Không thể chấm bài thi.' });
  }
});

router.get('/attempts/:attemptId', requireAuth, async (req, res) => {
  try {
    const data = await getAttemptDetail(req.user.sub, req.params.attemptId);
    return res.status(200).json(data);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('Get attempt detail error:', error);
    return res.status(500).json({ message: 'Không thể tải chi tiết bài thi.' });
  }
});

module.exports = router;
