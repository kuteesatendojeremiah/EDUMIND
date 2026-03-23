const { createClient } = require('@supabase/supabase-js');

// Graceful init — app works even without Supabase (uses in-memory fallback)
let supabase = null;
try {
  if (process.env.SUPABASE_URL && !process.env.SUPABASE_URL.includes('your-project')) {
    supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY
    );
    console.log('[DB] Connected to Supabase');
  } else {
    console.log('[DB] Supabase not configured — using in-memory store');
  }
} catch (e) {
  console.warn('[DB] Supabase init failed:', e.message);
}

// ── In-memory fallback (works without any DB config) ──
const mem = { users: [], documents: [], lessons: [], progress: [], qa: [], tests: [], schedules: [] };
const newId = () => require('crypto').randomUUID();
const now = () => new Date().toISOString();

async function dbOp(supaFn, memFn) {
  if (supabase) {
    try { return await supaFn(); }
    catch (e) { console.warn('[DB fallback]', e.message); }
  }
  return memFn();
}

// ── USERS ──────────────────────────────────────────────────
async function createUser({ email, name, passwordHash }) {
  return dbOp(
    async () => {
      const { data, error } = await supabase.from('users')
        .insert({ email, name, password_hash: passwordHash }).select().single();
      if (error) throw error;
      return data;
    },
    () => {
      const u = { id: newId(), email, name, password_hash: passwordHash, created_at: now() };
      mem.users.push(u); return u;
    }
  );
}

async function getUserByEmail(email) {
  return dbOp(
    async () => {
      const { data } = await supabase.from('users').select('*').eq('email', email).single();
      return data;
    },
    () => mem.users.find(u => u.email === email) || null
  );
}

async function getUserById(id) {
  return dbOp(
    async () => {
      const { data } = await supabase.from('users').select('*').eq('id', id).single();
      return data;
    },
    () => mem.users.find(u => u.id === id) || null
  );
}

// ── DOCUMENTS ─────────────────────────────────────────────
async function saveDocument({ userId, fileName, fileUrl, content, curriculum }) {
  return dbOp(
    async () => {
      const { data, error } = await supabase.from('documents')
        .insert({ user_id: userId, file_name: fileName, file_url: fileUrl, content, curriculum, created_at: now() })
        .select().single();
      if (error) throw error;
      return data;
    },
    () => {
      const d = { id: newId(), user_id: userId, file_name: fileName, file_url: fileUrl, content, curriculum, created_at: now() };
      mem.documents.push(d); return d;
    }
  );
}

async function getDocumentsByUser(userId) {
  return dbOp(
    async () => {
      const { data } = await supabase.from('documents').select('*')
        .eq('user_id', userId).order('created_at', { ascending: false });
      return data || [];
    },
    () => mem.documents.filter(d => d.user_id === userId)
  );
}

async function getDocumentById(id) {
  return dbOp(
    async () => {
      const { data } = await supabase.from('documents').select('*').eq('id', id).single();
      return data;
    },
    () => mem.documents.find(d => d.id === id) || null
  );
}

// ── LESSONS ───────────────────────────────────────────────
async function saveLesson({ documentId, userId, lessonData }) {
  return dbOp(
    async () => {
      const { data, error } = await supabase.from('lessons')
        .insert({ document_id: documentId, user_id: userId, ...lessonData })
        .select().single();
      if (error) throw error;
      return data;
    },
    () => {
      const l = { id: newId(), document_id: documentId, user_id: userId, ...lessonData, created_at: now() };
      mem.lessons.push(l); return l;
    }
  );
}

async function getLessonsByDocument(documentId) {
  return dbOp(
    async () => {
      const { data } = await supabase.from('lessons').select('*')
        .eq('document_id', documentId).order('lesson_number', { ascending: true });
      return data || [];
    },
    () => mem.lessons.filter(l => l.document_id === documentId)
      .sort((a, b) => a.lesson_number - b.lesson_number)
  );
}

async function getLessonById(id) {
  return dbOp(
    async () => {
      const { data } = await supabase.from('lessons').select('*').eq('id', id).single();
      return data;
    },
    () => mem.lessons.find(l => l.id === id) || null
  );
}

async function getLessonByNumber(documentId, lessonNumber) {
  return dbOp(
    async () => {
      const { data } = await supabase.from('lessons').select('*')
        .eq('document_id', documentId).eq('lesson_number', lessonNumber).single();
      return data;
    },
    () => mem.lessons.find(l => l.document_id === documentId && l.lesson_number === lessonNumber) || null
  );
}

async function updateLessonStatus(lessonId, status) {
  return dbOp(
    async () => {
      const { data, error } = await supabase.from('lessons')
        .update({ status, updated_at: now() }).eq('id', lessonId).select().single();
      if (error) throw error;
      return data;
    },
    () => {
      const l = mem.lessons.find(x => x.id === lessonId);
      if (l) { l.status = status; l.updated_at = now(); }
      return l;
    }
  );
}

async function updateLessonMedia(lessonId, { scriptJson, audioUrl, videoUrl, videoId, mediaStatus }) {
  const updates = {
    updated_at: now(),
    ...(scriptJson   !== undefined && { script: scriptJson }),
    ...(audioUrl     !== undefined && { audio_url: audioUrl }),
    ...(videoUrl     !== undefined && { video_url: videoUrl }),
    ...(videoId      !== undefined && { video_id: videoId }),
    ...(mediaStatus  !== undefined && { media_status: mediaStatus }),
  };
  return dbOp(
    async () => {
      const { data, error } = await supabase.from('lessons')
        .update(updates).eq('id', lessonId).select().single();
      if (error) throw error;
      return data;
    },
    () => {
      const l = mem.lessons.find(x => x.id === lessonId);
      if (l) Object.assign(l, updates);
      return l;
    }
  );
}

async function unlockNextLesson(documentId, currentLessonNumber) {
  return dbOp(
    async () => {
      const { data } = await supabase.from('lessons').select('id')
        .eq('document_id', documentId)
        .eq('lesson_number', currentLessonNumber + 1)
        .single();
      if (data) {
        await supabase.from('lessons')
          .update({ status: 'unlocked', updated_at: now() })
          .eq('id', data.id);
      }
      return data;
    },
    () => {
      const next = mem.lessons.find(l =>
        l.document_id === documentId && l.lesson_number === currentLessonNumber + 1
      );
      if (next) { next.status = 'unlocked'; next.updated_at = now(); }
      return next;
    }
  );
}

// ── PROGRESS ──────────────────────────────────────────────
async function saveProgress({ userId, documentId, lessonId, watchedSeconds, completed }) {
  return dbOp(
    async () => {
      const { data, error } = await supabase.from('progress').upsert(
        { user_id: userId, document_id: documentId, lesson_id: lessonId,
          watched_seconds: watchedSeconds, completed, updated_at: now() },
        { onConflict: 'user_id,lesson_id' }
      ).select().single();
      if (error) throw error;
      return data;
    },
    () => {
      const ex = mem.progress.find(p => p.user_id === userId && p.lesson_id === lessonId);
      if (ex) { Object.assign(ex, { watched_seconds: watchedSeconds, completed, updated_at: now() }); return ex; }
      const p = { id: newId(), user_id: userId, document_id: documentId, lesson_id: lessonId,
        watched_seconds: watchedSeconds, completed, updated_at: now() };
      mem.progress.push(p); return p;
    }
  );
}

async function getProgressByUser(userId) {
  return dbOp(
    async () => {
      const { data } = await supabase.from('progress')
        .select('*, lessons(title, duration, lesson_number)').eq('user_id', userId);
      return data || [];
    },
    () => mem.progress.filter(p => p.user_id === userId)
  );
}

// ── Q&A ───────────────────────────────────────────────────
async function saveQuestion({ userId, lessonId, question, answer }) {
  return dbOp(
    async () => {
      const { data, error } = await supabase.from('qa_history')
        .insert({ user_id: userId, lesson_id: lessonId, question, answer, created_at: now() })
        .select().single();
      if (error) throw error;
      return data;
    },
    () => {
      const q = { id: newId(), user_id: userId, lesson_id: lessonId, question, answer, created_at: now() };
      mem.qa.push(q); return q;
    }
  );
}

async function getQAByLesson(userId, lessonId) {
  return dbOp(
    async () => {
      const { data } = await supabase.from('qa_history').select('*')
        .eq('user_id', userId).eq('lesson_id', lessonId).order('created_at', { ascending: true });
      return data || [];
    },
    () => mem.qa.filter(q => q.user_id === userId && q.lesson_id === lessonId)
  );
}

// ── TESTS ─────────────────────────────────────────────────
async function saveTestResult({ userId, lessonId, score, totalPoints, answers, corrections }) {
  return dbOp(
    async () => {
      const { data, error } = await supabase.from('test_results')
        .insert({ user_id: userId, lesson_id: lessonId, score, total_points: totalPoints,
          answers: JSON.stringify(answers), corrections: JSON.stringify(corrections),
          passed: score >= 60, created_at: now() })
        .select().single();
      if (error) throw error;
      return data;
    },
    () => {
      const r = { id: newId(), user_id: userId, lesson_id: lessonId, score,
        total_points: totalPoints, answers, corrections, passed: score >= 60, created_at: now() };
      mem.tests.push(r); return r;
    }
  );
}

async function getTestResultsByUser(userId) {
  return dbOp(
    async () => {
      const { data } = await supabase.from('test_results')
        .select('*, lessons(title)').eq('user_id', userId).order('created_at', { ascending: false });
      return data || [];
    },
    () => mem.tests.filter(r => r.user_id === userId)
  );
}

// ── SCHEDULES ─────────────────────────────────────────────
async function saveSchedule({ userId, documentId, schedule }) {
  return dbOp(
    async () => {
      const { data, error } = await supabase.from('schedules').upsert(
        { user_id: userId, document_id: documentId, schedule_data: JSON.stringify(schedule), updated_at: now() },
        { onConflict: 'user_id,document_id' }
      ).select().single();
      if (error) throw error;
      return data;
    },
    () => {
      const ex = mem.schedules.find(s => s.user_id === userId && s.document_id === documentId);
      if (ex) { ex.schedule_data = JSON.stringify(schedule); return ex; }
      const s = { id: newId(), user_id: userId, document_id: documentId, schedule_data: JSON.stringify(schedule) };
      mem.schedules.push(s); return s;
    }
  );
}

async function getScheduleByUser(userId, documentId) {
  return dbOp(
    async () => {
      const { data } = await supabase.from('schedules').select('*')
        .eq('user_id', userId).eq('document_id', documentId).single();
      return data;
    },
    () => mem.schedules.find(s => s.user_id === userId && s.document_id === documentId) || null
  );
}

// ── FILE STORAGE ──────────────────────────────────────────
async function uploadFile(buffer, filePath, contentType) {
  if (!supabase) return `/uploads/${filePath.split('/').pop()}`;
  const { data, error } = await supabase.storage
    .from('documents').upload(filePath, buffer, { contentType, upsert: true });
  if (error) throw error;
  const { data: urlData } = supabase.storage.from('documents').getPublicUrl(filePath);
  return urlData.publicUrl;
}

module.exports = {
  createUser, getUserByEmail, getUserById,
  saveDocument, getDocumentsByUser, getDocumentById,
  saveLesson, getLessonsByDocument, getLessonById, getLessonByNumber,
  updateLessonStatus, updateLessonMedia, unlockNextLesson,
  saveProgress, getProgressByUser,
  saveQuestion, getQAByLesson,
  saveTestResult, getTestResultsByUser,
  saveSchedule, getScheduleByUser,
  uploadFile,
};
