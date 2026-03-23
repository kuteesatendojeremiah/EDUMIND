const express = require('express');
const router = express.Router();

const { generateTestQuestions, gradeShortAnswer } = require('../services/claudeService');
const { saveTestResult, getTestResultsByUser } = require('../services/dbService');
const { authenticate } = require('../middleware/auth');

/**
 * POST /api/tests/generate
 * Generate test questions for a completed lesson
 */
router.post('/generate', authenticate, async (req, res) => {
  try {
    const { lessonId, lessonTitle, lessonContent, keyPoints, studentLevel, numQuestions } = req.body;

    const testData = await generateTestQuestions(
      lessonTitle,
      lessonContent || '',
      keyPoints || [],
      studentLevel || 'Intermediate',
      numQuestions || 5
    );

    res.json({
      success: true,
      lessonId,
      lessonTitle,
      test: testData
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/tests/submit
 * Submit answers, get instant grading + corrections
 */
router.post('/submit', authenticate, async (req, res) => {
  try {
    const { lessonId, questions, studentAnswers } = req.body;

    let totalScore = 0;
    let totalPoints = 0;
    const corrections = [];

    for (const q of questions) {
      totalPoints += q.points;
      const studentAnswer = studentAnswers[q.id];

      if (q.type === 'mcq') {
        const isCorrect = studentAnswer === q.correctAnswer;
        const points = isCorrect ? q.points : 0;
        totalScore += points;
        corrections.push({
          questionId: q.id,
          question: q.question,
          studentAnswer,
          correctAnswer: q.correctAnswer,
          isCorrect,
          points,
          earned: points,
          explanation: q.explanation
        });
      } else if (q.type === 'truefalse') {
        const isCorrect = String(studentAnswer) === String(q.correctAnswer);
        const points = isCorrect ? q.points : 0;
        totalScore += points;
        corrections.push({
          questionId: q.id,
          question: q.question,
          studentAnswer,
          correctAnswer: q.correctAnswer,
          isCorrect,
          points,
          earned: points,
          explanation: q.explanation
        });
      } else if (q.type === 'shortanswer') {
        // AI grades short answers
        const grade = await gradeShortAnswer(
          q.question,
          studentAnswer || '',
          q.sampleAnswer,
          q.keywords || []
        );
        totalScore += grade.score;
        corrections.push({
          questionId: q.id,
          question: q.question,
          studentAnswer,
          correctAnswer: q.sampleAnswer,
          isCorrect: grade.correct,
          points: q.points,
          earned: grade.score,
          explanation: grade.feedback
        });
      }
    }

    const scorePercent = Math.round((totalScore / totalPoints) * 100);
    const passed = scorePercent >= 60;

    // Save to DB
    const result = await saveTestResult({
      userId: req.user.id,
      lessonId,
      score: scorePercent,
      totalPoints,
      answers: studentAnswers,
      corrections
    });

    res.json({
      success: true,
      score: scorePercent,
      totalPoints,
      earned: totalScore,
      passed,
      grade: scorePercent >= 90 ? 'A' : scorePercent >= 80 ? 'B' : scorePercent >= 70 ? 'C' : scorePercent >= 60 ? 'D' : 'F',
      message: passed
        ? scorePercent >= 80
          ? '🏆 Excellent! Outstanding performance!'
          : '🎯 Good job! You passed!'
        : '📚 Keep studying — you need 60% to pass. Review the lesson and try again.',
      corrections,
      resultId: result.id
    });

  } catch (err) {
    console.error('Test submit error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/tests/history
 * Get all test results for the student
 */
router.get('/history', authenticate, async (req, res) => {
  try {
    const results = await getTestResultsByUser(req.user.id);
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
