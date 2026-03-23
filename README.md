# 🎓 EduMind AI — Virtual Instructor Platform

A full-stack web application that converts uploaded notes/PDFs into personalized AI-powered video lessons with a virtual instructor, live Q&A, scheduling, and instant tests.

---

## 🗂️ Project Structure

```
edumind/
├── frontend/          # Next.js 14 React frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/            # Reusable UI components
│   │   │   ├── lesson/        # Video player, transcript, raise hand
│   │   │   ├── test/          # Quiz engine, results
│   │   │   ├── dashboard/     # Stats, progress cards
│   │   │   └── schedule/      # Timetable, calendar
│   │   ├── pages/             # Next.js pages (routing)
│   │   ├── hooks/             # Custom React hooks
│   │   ├── lib/               # API calls, utilities
│   │   └── styles/            # Global CSS
│   └── public/
├── backend/           # Node.js + Express API
│   ├── routes/        # API route handlers
│   ├── services/      # Claude AI, ElevenLabs, HeyGen integrations
│   ├── middleware/    # Auth, upload, error handling
│   └── utils/         # PDF parsing, helpers
└── docs/              # API docs, architecture diagrams
```

---

## ⚡ Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn
- API Keys (see below)

### 1. Clone & Install

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Environment Variables

**backend/.env**
```
PORT=4000
ANTHROPIC_API_KEY=your_claude_api_key
ELEVENLABS_API_KEY=your_elevenlabs_key
HEYGEN_API_KEY=your_heygen_key
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
JWT_SECRET=your_jwt_secret
MAX_FILE_SIZE_MB=50
```

**frontend/.env.local**
```
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. Run Development

```bash
# Terminal 1 — Backend
cd backend && npm run dev
# Runs on http://localhost:4000

# Terminal 2 — Frontend
cd frontend && npm run dev
# Runs on http://localhost:3000
```

---

## 🔑 API Keys Needed

| Service | Purpose | Get Key |
|---------|---------|---------|
| [Anthropic Claude](https://console.anthropic.com) | AI lesson generation + Q&A | Required |
| [ElevenLabs](https://elevenlabs.io) | Natural AI voice | Optional |
| [HeyGen](https://heygen.com) | Video avatar instructor | Optional |
| [Supabase](https://supabase.com) | Database + file storage | Required |

---

## 🚀 Features
- 📄 PDF/DOCX/TXT upload with automatic parsing
- 🧠 AI-powered lesson generation (Claude)
- 🎥 Virtual AI video instructor
- ✋ Raise hand — live Q&A mid-lesson
- 📅 Personalized study schedule & timetable
- ☕ Auto breaks every 25 minutes
- 📝 Auto-generated tests with instant marking
- 💾 Full progress history & storage
- 🔒 Lesson locking (unlock as you complete)
