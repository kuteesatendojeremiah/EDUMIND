const express = require('express');
const router = express.Router();

const { generateSchedule } = require('../services/claudeService');
const { saveSchedule, getScheduleByUser, getDocumentById } = require('../services/dbService');
const { authenticate } = require('../middleware/auth');

/**
 * POST /api/schedule/generate
 */
router.post('/generate', authenticate, async (req, res) => {
  try {
    const { documentId, studyDays, preferredTime, sessionMinutes, targetDate } = req.body;

    const doc = await getDocumentById(documentId);
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    const schedule = await generateSchedule(doc.curriculum, {
      studyDays, preferredTime, sessionMinutes,
      startDate: new Date().toISOString().split('T')[0],
      targetDate
    });

    await saveSchedule({ userId: req.user.id, documentId, schedule });

    res.json({ success: true, schedule });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/schedule/:documentId
 */
router.get('/:documentId', authenticate, async (req, res) => {
  try {
    const sched = await getScheduleByUser(req.user.id, req.params.documentId);
    if (!sched) return res.status(404).json({ error: 'No schedule found' });
    res.json({ schedule: JSON.parse(sched.schedule_data) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * PUT /api/schedule/:documentId
 * Update/reschedule
 */
router.put('/:documentId', authenticate, async (req, res) => {
  try {
    const { updatedSchedule } = req.body;
    await saveSchedule({ userId: req.user.id, documentId: req.params.documentId, schedule: updatedSchedule });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
