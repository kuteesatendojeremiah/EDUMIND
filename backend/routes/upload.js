const express = require('express');
const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');
const { v4: uuidv4 } = require('uuid');

const { extractText }                    = require('../utils/documentParser');
const { analyzeDocument, generateLessonScript, generateSchedule } = require('../services/claudeService');
const { textToSpeech }                   = require('../services/elevenLabsService');
const { createAvatarVideo, getVideoStatus } = require('../services/heygenService');
const {
  uploadFile, saveDocument, saveLesson,
  updateLessonMedia, saveSchedule
} = require('../services/dbService');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// ── Multer — save uploads to /uploads/tmp ──
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', 'uploads', 'tmp');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => cb(null, `${uuidv4()}${path.extname(file.originalname)}`)
});

const upload = multer({
  storage,
  limits: { fileSize: (parseInt(process.env.MAX_FILE_SIZE_MB) || 50) * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.docx', '.txt'];
    if (allowed.includes(path.extname(file.originalname).toLowerCase())) cb(null, true);
    else cb(new Error('Only PDF, DOCX, and TXT files are supported'));
  }
});

// ─────────────────────────────────────────────────────────────────
// POST /api/upload
// Full pipeline:
//   1. Extract text from file
//   2. Upload raw file to storage
//   3. Claude analyses → builds curriculum
//   4. Save document + lessons to DB
//   5. Generate schedule if prefs provided
//   6. Respond immediately (media generation runs in background)
//   7. Background: for each lesson → script → audio → avatar video
// ─────────────────────────────────────────────────────────────────
router.post('/', authenticate, upload.single('document'), async (req, res) => {
  const file = req.file;
  if (!file) return res.status(400).json({ error: 'No file uploaded' });

  try {
    // ── 1. Extract text ──
    const extracted = await extractText(file.path, file.mimetype);

    // ── 2. Upload raw file to storage ──
    let fileUrl = `/uploads/tmp/${path.basename(file.path)}`;
    try {
      const buffer = fs.readFileSync(file.path);
      fileUrl = await uploadFile(buffer, `documents/${req.user.id}/${file.filename}`, file.mimetype);
    } catch {
      console.warn('[Upload] Storage upload failed — keeping local path');
    }

    // ── 3. Claude analyses document ──
    const studentLevel = req.body.level || 'Intermediate';
    const curriculum = await analyzeDocument(extracted.text, file.originalname, studentLevel);

    // ── 4. Save document to DB ──
    const doc = await saveDocument({
      userId:     req.user.id,
      fileName:   file.originalname,
      fileUrl,
      content:    extracted.text.substring(0, 50000),
      curriculum
    });

    // ── 5. Save each lesson skeleton to DB ──
    const savedLessons = [];
    for (const lesson of curriculum.lessons) {
      const saved = await saveLesson({
        documentId: doc.id,
        userId:     req.user.id,
        lessonData: {
          lesson_number: lesson.id,
          title:         lesson.title,
          duration:      lesson.duration,
          summary:       lesson.summary,
          topics:        JSON.stringify(lesson.topics    || []),
          key_points:    JSON.stringify(lesson.keyPoints || []),
          status:        lesson.id === 1 ? 'unlocked' : 'locked',
          media_status:  'pending',   // pending → processing → ready
          script:        null,
          audio_url:     null,
          video_url:     null,
          video_id:      null,
        }
      });
      savedLessons.push({ ...saved, _curriculumLesson: lesson });
    }

    // ── 6. Generate schedule if prefs provided ──
    if (req.body.preferences) {
      try {
        const prefs = JSON.parse(req.body.preferences);
        const schedule = await generateSchedule(curriculum, {
          ...prefs,
          startDate: new Date().toISOString().split('T')[0]
        });
        await saveSchedule({ userId: req.user.id, documentId: doc.id, schedule });
      } catch (schedErr) {
        console.warn('[Upload] Schedule generation failed:', schedErr.message);
      }
    }

    // Cleanup temp file
    try { fs.unlinkSync(file.path); } catch {}

    // ── 7. Respond immediately ──
    res.json({
      success: true,
      document: {
        id:        doc.id,
        fileName:  file.originalname,
        wordCount: extracted.wordCount,
        pageCount: extracted.pageCount,
      },
      curriculum: {
        subject:        curriculum.subject,
        totalLessons:   curriculum.totalLessons,
        estimatedHours: curriculum.estimatedHours,
        difficulty:     curriculum.difficulty,
        lessons: curriculum.lessons.map(l => ({
          id:       l.id,
          title:    l.title,
          duration: l.duration,
          summary:  l.summary,
        }))
      }
    });

    // ── 8. Background: generate script + audio + video for Lesson 1 first ──
    //    (remaining lessons generated lazily when student opens them)
    generateLessonMediaBackground(savedLessons[0], curriculum, extracted.text, studentLevel)
      .catch(err => console.error('[Media BG] Lesson 1 media failed:', err.message));

  } catch (err) {
    try { if (file?.path && fs.existsSync(file.path)) fs.unlinkSync(file.path); } catch {}
    console.error('[Upload] Error:', err);
    res.status(500).json({ error: err.message || 'Failed to process document' });
  }
});

// ─────────────────────────────────────────────────────────────────
// Background media generation pipeline for one lesson
// Script → TTS Audio → HeyGen Avatar Video
// ─────────────────────────────────────────────────────────────────
async function generateLessonMediaBackground(savedLesson, curriculum, fullText, studentLevel) {
  const lessonId = savedLesson.id;
  const currLesson = savedLesson._curriculumLesson;
  console.log(`[Media BG] Starting media generation for: ${currLesson.title}`);

  try {
    await updateLessonMedia(lessonId, { mediaStatus: 'processing' });

    // ── Step A: Generate teaching script with Claude ──
    const scriptData = await generateLessonScript(
      currLesson.title,
      extractLessonContent(fullText, curriculum.lessons, currLesson.id),
      currLesson.keyPoints || [],
      studentLevel,
      curriculum.subject
    );
    await updateLessonMedia(lessonId, { scriptJson: JSON.stringify(scriptData) });
    console.log(`[Media BG] Script ready for lesson ${currLesson.id}`);

    // ── Step B: Convert script to voice audio (ElevenLabs) ──
    const fullScriptText = scriptData.scriptBlocks.map(b => b.text).join('\n\n');
    const audioFileName  = `lesson_${lessonId}`;
    const audioUrl       = await textToSpeech(fullScriptText, audioFileName);

    if (audioUrl) {
      await updateLessonMedia(lessonId, { audioUrl });
      console.log(`[Media BG] Audio ready for lesson ${currLesson.id}: ${audioUrl}`);
    } else {
      console.warn(`[Media BG] ElevenLabs skipped (no API key) for lesson ${currLesson.id}`);
    }

    // ── Step C: Create HeyGen avatar video ──
    const videoJob = await createAvatarVideo({
      audioUrl:   audioUrl ? `${process.env.BASE_URL || 'http://localhost:4000'}${audioUrl}` : null,
      scriptText: fullScriptText,
    });

    if (videoJob?.videoId) {
      await updateLessonMedia(lessonId, { videoId: videoJob.videoId, mediaStatus: 'rendering' });
      console.log(`[Media BG] HeyGen rendering started, videoId: ${videoJob.videoId}`);

      // ── Step D: Poll HeyGen until video is ready ──
      const videoUrl = await pollVideoUntilReady(videoJob.videoId);
      if (videoUrl) {
        await updateLessonMedia(lessonId, { videoUrl, mediaStatus: 'ready' });
        console.log(`[Media BG] ✅ Video ready for lesson ${currLesson.id}: ${videoUrl}`);
      } else {
        await updateLessonMedia(lessonId, { mediaStatus: 'script_only' });
      }
    } else {
      // No HeyGen key — mark as script_only (animated avatar still works on frontend)
      await updateLessonMedia(lessonId, { mediaStatus: 'script_only' });
      console.log(`[Media BG] HeyGen skipped — lesson ${currLesson.id} marked script_only`);
    }

  } catch (err) {
    await updateLessonMedia(lessonId, { mediaStatus: 'error' }).catch(() => {});
    console.error(`[Media BG] Error for lesson ${currLesson.id}:`, err.message);
  }
}

// Poll HeyGen video status every 10s for up to 10 minutes
async function pollVideoUntilReady(videoId, maxAttempts = 60) {
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(r => setTimeout(r, 10000)); // wait 10s
    try {
      const status = await getVideoStatus(videoId);
      if (!status) continue;
      if (status.status === 'completed') return status.video_url;
      if (status.status === 'failed')    { console.error('[HeyGen] Video failed:', status); return null; }
      console.log(`[HeyGen] Polling ${i + 1}/${maxAttempts} — status: ${status.status}`);
    } catch (e) {
      console.warn('[HeyGen] Poll error:', e.message);
    }
  }
  return null;
}

// Extract the portion of text relevant to a given lesson
function extractLessonContent(fullText, lessons, lessonId) {
  if (!lessons?.length || !fullText) return fullText?.substring(0, 4000) || '';
  const total   = lessons.length;
  const chunkSz = Math.floor(fullText.length / total);
  const start   = (lessonId - 1) * chunkSz;
  const end     = lessonId * chunkSz;
  return fullText.substring(start, end);
}

// Export background function so lessons route can call it on-demand too
module.exports = router;
module.exports.generateLessonMediaBackground = generateLessonMediaBackground;
