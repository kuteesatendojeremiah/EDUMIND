const express = require('express');
const router  = express.Router();

const { generateLessonMediaBackground } = require('./upload');
const {
  getLessonsByDocument, getDocumentById, getLessonById,
  updateLessonStatus, unlockNextLesson,
  saveProgress, getProgressByUser
} = require('../services/dbService');
const { authenticate } = require('../middleware/auth');

// GET single lesson by ID or number
router.get('/single/:lessonId', authenticate, async (req, res) => {
  try {
    let lesson = await getLessonById(req.params.lessonId);

    // If not found by UUID, try finding by lesson number
    if (!lesson) {
      const allLessons = [];
      return res.status(404).json({ error: 'Lesson not found' });
    }

    res.json({
      lesson: {
        ...lesson,
        topics:    safeJson(lesson.topics,    []),
        keyPoints: safeJson(lesson.key_points, []),
        script:    safeJson(lesson.script,    null),
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET all lessons for a document
router.get('/:documentId', authenticate, async (req, res) => {
  try {
    const doc = await getDocumentById(req.params.documentId);
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    const [lessons, progress] = await Promise.all([
      getLessonsByDocument(req.params.documentId),
      getProgressByUser(req.user.id)
    ]);

    const progressMap = {};
    progress.forEach(p => { progressMap[p.lesson_id] = p; });

    const enriched = lessons.map(l => ({
      ...l,
      topics:    safeJson(l.topics,    []),
      keyPoints: safeJson(l.key_points, []),
      script:    safeJson(l.script,    null),
      progress:  progressMap[l.id] || null,
    }));

    res.json({
      lessons:  enriched,
      document: { id: doc.id, fileName: doc.file_name, curriculum: doc.curriculum }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST prepare lesson media
router.post('/:lessonId/prepare', authenticate, async (req, res) => {
  try {
    const lesson = await getLessonById(req.params.lessonId);
    if (!lesson) return res.status(404).json({ error: 'Lesson not found' });

    if (lesson.media_status === 'ready') {
      return res.json({ status: 'ready', videoUrl: lesson.video_url, audioUrl: lesson.audio_url });
    }
    if (lesson.media_status === 'processing' || lesson.media_status === 'rendering') {
      return res.json({ status: lesson.media_status, message: 'Already generating' });
    }

    const doc = await getDocumentById(lesson.document_id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    const curriculum   = safeJson(doc.curriculum, {});
    const studentLevel = curriculum?.difficulty || 'Intermediate';
    const currLesson   = curriculum?.lessons?.find(l => l.id === lesson.lesson_number) || {
      id: lesson.lesson_number, title: lesson.title,
      keyPoints: safeJson(lesson.key_points, []),
    };

    res.json({ status: 'started', message: 'Generating lesson content...', estimatedSeconds: 30 });

    generateLessonMediaBackground(
      { id: lesson.id, _curriculumLesson: currLesson },
      curriculum, doc.content || '', studentLevel
    ).catch(err => console.error('[Prepare BG]', err.message));

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET lesson script
router.get('/:lessonId/script', authenticate, async (req, res) => {
  try {
    const lesson = await getLessonById(req.params.lessonId);
    if (!lesson) return res.status(404).json({ error: 'Lesson not found' });

    const script = safeJson(lesson.script, null);
    res.json({
      lessonId:    req.params.lessonId,
      mediaStatus: lesson.media_status || 'pending',
      script: script || {
        scriptBlocks: [
          { blockId: 1, type: 'intro', text: `Welcome to ${lesson.title}! Your lesson is being prepared...`, durationSeconds: 10 }
        ],
        totalDuration: 10
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST save progress
router.post('/:lessonId/progress', authenticate, async (req, res) => {
  try {
    const { watchedSeconds, completed, documentId } = req.body;

    const progress = await saveProgress({
      userId:         req.user.id,
      documentId,
      lessonId:       req.params.lessonId,
      watchedSeconds: Number(watchedSeconds),
      completed:      Boolean(completed)
    });

    if (completed) {
      await updateLessonStatus(req.params.lessonId, 'completed');
      const lesson = await getLessonById(req.params.lessonId);
      if (lesson) await unlockNextLesson(documentId, lesson.lesson_number);
    }

    res.json({ success: true, progress });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET video status
router.get('/video/:videoId/status', authenticate, async (req, res) => {
  try {
    const { getVideoStatus } = require('../services/heygenService');
    const status = await getVideoStatus(req.params.videoId);
    res.json({ status: status || { status: 'unknown' } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function safeJson(val, fallback) {
  if (!val) return fallback;
  if (typeof val === 'object') return val;
  try { return JSON.parse(val); } catch { return fallback; }
}

module.exports = router;