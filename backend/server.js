require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');

const uploadRoutes = require('./routes/upload');
const lessonRoutes = require('./routes/lessons');
const qaRoutes = require('./routes/qa');
const testRoutes = require('./routes/tests');
const scheduleRoutes = require('./routes/schedule');
const authRoutes = require('./routes/auth');
const progressRoutes = require('./routes/progress');

const { errorHandler } = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 4000;

// ── Security ──
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));

// ── Rate limiting ──
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// ── Body parsing ──
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── Static uploads ──
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── Health check ──
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    services: {
      claude: !!process.env.ANTHROPIC_API_KEY,
      elevenlabs: !!process.env.ELEVENLABS_API_KEY,
      heygen: !!process.env.HEYGEN_API_KEY,
      supabase: !!process.env.SUPABASE_URL,
    }
  });
});

// ── Routes ──
app.use('/api/auth',     authRoutes);
app.use('/api/upload',   uploadRoutes);
app.use('/api/lessons',  lessonRoutes);
app.use('/api/qa',       qaRoutes);
app.use('/api/tests',    testRoutes);
app.use('/api/schedule', scheduleRoutes);
app.use('/api/progress', progressRoutes);

// ── Error handler ──
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`\n🎓 EduMind AI Backend running on http://localhost:${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/health\n`);
});

module.exports = app;
