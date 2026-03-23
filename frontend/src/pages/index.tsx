import { useRouter } from 'next/router';
import { useAuth } from '../lib/auth';
import { useEffect } from 'react';
import Head from 'next/head';

const features = [
  { icon: '🎥', title: 'AI Video Instructor', desc: 'Prof. Maya teaches your notes with real speech, gestures & examples' },
  { icon: '✋', title: 'Raise Hand Live', desc: 'Pause anytime, ask a question — AI answers like a real teacher' },
  { icon: '📅', title: 'Personal Schedule', desc: 'Auto timetable built around your days, time & session length' },
  { icon: '☕', title: 'Auto Breaks', desc: 'Smart break reminders every 25 minutes to keep your focus sharp' },
  { icon: '📝', title: 'Instant Tests', desc: 'Auto-generated quiz after each lesson with AI grading & corrections' },
  { icon: '💾', title: 'Full History', desc: 'All sessions, scores, Q&A saved — replay any lesson anytime' },
];

export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) router.replace('/dashboard');
  }, [user, loading]);

  return (
    <>
      <Head>
        <title>EduMind AI — Virtual Instructor Platform</title>
        <meta name="description" content="Upload your notes, get a personalized AI video instructor" />
        <link rel="icon" href="/favicon.ico" />
      </Head>

      <main className="min-h-screen flex flex-col items-center justify-center px-5 py-16 relative overflow-hidden"
        style={{ background: 'radial-gradient(ellipse at 20% 50%, rgba(108,99,255,0.15) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(255,107,157,0.1) 0%, transparent 50%), var(--bg)' }}>

        {/* Grid dots */}
        <div className="absolute inset-0 grid-bg pointer-events-none" />

        {/* Badge */}
        <div className="relative z-10 flex items-center gap-2 px-4 py-2 rounded-full mb-8 text-sm font-mono"
          style={{ background: 'rgba(108,99,255,0.15)', border: '1px solid rgba(108,99,255,0.3)', color: 'var(--accent)' }}>
          <span className="w-2 h-2 rounded-full bg-accent animate-pulse-slow" style={{ background: 'var(--accent)' }} />
          AI-Powered Learning Platform
        </div>

        {/* Hero */}
        <div className="relative z-10 text-center max-w-4xl">
          <h1 className="font-syne font-extrabold leading-none tracking-tight mb-6"
            style={{ fontSize: 'clamp(42px, 7vw, 88px)' }}>
            <span className="block" style={{ color: 'var(--text)' }}>Learn Smarter</span>
            <span className="block gradient-text">with EduMind AI</span>
          </h1>
          <p className="text-lg mb-10 leading-relaxed max-w-xl mx-auto font-light" style={{ color: 'var(--text2)' }}>
            Upload your notes or textbooks and watch a personalized AI instructor teach every concept —
            with real examples, live Q&amp;A, tests, and a custom schedule built just for you.
          </p>

          <div className="flex gap-4 justify-center flex-wrap mb-20">
            <button onClick={() => router.push('/setup')}
              className="px-9 py-4 rounded-xl font-syne font-semibold text-base text-white transition-all duration-300"
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent2))', boxShadow: '0 4px 24px rgba(108,99,255,0.4)' }}
              onMouseEnter={e => (e.currentTarget.style.transform = 'translateY(-2px)')}
              onMouseLeave={e => (e.currentTarget.style.transform = 'translateY(0)')}>
              🚀 Start Learning Free
            </button>
            <button onClick={() => router.push('/login')}
              className="px-9 py-4 rounded-xl font-medium text-base transition-all duration-300"
              style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text)' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--accent)'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text)'; }}>
              Sign In
            </button>
          </div>

          {/* Features */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 max-w-3xl mx-auto">
            {features.map((f, i) => (
              <div key={i} className="text-left p-6 rounded-2xl transition-all duration-300 cursor-default"
                style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.transform = 'translateY(-4px)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'translateY(0)'; }}>
                <div className="text-3xl mb-3">{f.icon}</div>
                <div className="font-syne font-bold text-sm mb-1">{f.title}</div>
                <div className="text-xs leading-relaxed" style={{ color: 'var(--text2)' }}>{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
