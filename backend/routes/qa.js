const express = require('express');
const router = express.Router();

const { answerStudentQuestion } = require('../services/claudeService');
const { saveQuestion, getQAByLesson } = require('../services/dbService');
const { authenticate } = require('../middleware/auth');

/**
 * POST /api/qa/ask
 * Student raises hand and asks a question mid-lesson
 */
router.post('/ask', authenticate, async (req, res) => {
  try {
    const { question, lessonId, lessonTitle, subject, conversationHistory } = req.body;

    if (!question?.trim()) {
      return res.status(400).json({ error: 'Question cannot be empty' });
    }

    // Get AI answer from Claude as Prof. Maya
    const answer = await answerStudentQuestion(
      question,
      lessonTitle || 'Current Lesson',
      subject || 'General Subject',
      conversationHistory || []
    );

    // Save to history
    await saveQuestion({
      userId: req.user.id,
      lessonId,
      question,
      answer
    });

    res.json({
      success: true,
      question,
      answer,
      instructor: 'Prof. Maya',
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    console.error('Q&A error:', err);
    res.status(500).json({ error: err.message || 'Failed to get answer' });
  }
});

/**
 * GET /api/qa/history/:lessonId
 * Get all Q&A history for a lesson
 */
router.get('/history/:lessonId', authenticate, async (req, res) => {
  try {
    const history = await getQAByLesson(req.user.id, req.params.lessonId);
    res.json({ history });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
