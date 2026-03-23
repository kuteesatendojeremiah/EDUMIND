const express = require('express');
const router = express.Router();
const { getProgressByUser, getTestResultsByUser } = require('../services/dbService');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, async (req, res) => {
  try {
    const [progress, testResults] = await Promise.all([
      getProgressByUser(req.user.id),
      getTestResultsByUser(req.user.id)
    ]);

    const completedLessons = progress.filter(p => p.completed).length;
    const avgScore = testResults.length
      ? Math.round(testResults.reduce((s, t) => s + t.score, 0) / testResults.length)
      : 0;
    const totalStudySeconds = progress.reduce((s, p) => s + (p.watched_seconds || 0), 0);

    res.json({
      completedLessons,
      totalLessons: progress.length,
      avgScore,
      totalStudyMinutes: Math.round(totalStudySeconds / 60),
      testResults: testResults.slice(0, 5),
      recentActivity: progress.slice(0, 5)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
