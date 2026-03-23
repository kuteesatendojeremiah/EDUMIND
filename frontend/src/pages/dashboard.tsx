import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../lib/auth';
import { getProgress, getLessons } from '../lib/api';
import AppLayout from '../components/ui/AppLayout';
import Head from 'next/head';
import toast from 'react-hot-toast';

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [dbLessons, setDbLessons] = useState<any[]>([]);
  const [curriculum, setCurriculum] = useState<any>(null);
  const [docId, setDocId] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [user, loading]);

  useEffect(() => {
    const stored = localStorage.getItem('edumind_curriculum');
    if (stored) setCurriculum(JSON.parse(stored));

    const id = localStorage.getItem('edumind_current_doc');
    setDocId(id);

    if (id) {
      getLessons(id)
        .then(d => setDbLessons(d.lessons || []))
        .catch(() => {});
    }
    getProgress().then(setStats).catch(() => {});
  }, []);

  // Get real DB lesson ID by lesson number
  const getRealLessonId = (lessonNumber: number) => {
    const found = dbLessons.find((l: any) => l.lesson_number === lessonNumber);
    return found?.id || null;
  };

  const statCards = [
    { val: stats?.completedLessons ?? '–', label: 'Lessons Complete', color: 'var(--accent)' },
    { val: stats?.avgScore ? `${stats.avgScore}%` : '–', label: 'Avg Test Score', color: 'var(--gold)' },
    { val: stats?.totalStudyMinutes ? `${Math.round(stats.totalStudyMinutes / 60)}h` : '–', label: 'Study Time', color: 'var(--accent3)' },
    { val: '–', label: 'Questions Asked', color: 'var(--accent2)' },
  ];

  const handleLessonClick = (l: any, i: number, isDone: boolean, isCurrent: boolean) => {
    if (i !== 0 && !isDone && !isCurrent) {
      toast.error('Complete previous lessons first');
      return;
    }
    const realId = getRealLessonId(l.id);
    if (!realId) {
      toast.error('Lesson not ready yet — please wait a moment and refresh');
      return;
    }
    router.push(`/lesson/${docId}/${realId}`);
  };

  return (
    <>
      <Head><title>Dashboard — EduMind AI</title></Head>
      <AppLayout active="dashboard">
        <div className="p-7 overflow-y-auto flex-1">
          <div className="mb-8">
            <p className="text-sm mb-1" style={{ color: 'var(--text2)' }}>Welcome back, {user?.name?.split(' ')[0]} 👋</p>
            <h1 className="font-syne font-extrabold text-4xl">Your Learning Dashboard</h1>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {statCards.map((s, i) => (
              <div key={i} className="p-5 rounded-2xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <div className="font-syne font-extrabold text-4xl mb-1" style={{ color: s.color }}>{s.val}</div>
                <div className="text-sm" style={{ color: 'var(--text2)' }}>{s.label}</div>
              </div>
            ))}
          </div>

          {!curriculum && (
            <div className="rounded-2xl p-10 text-center mb-8" style={{ background: 'var(--card)', border: '2px dashed var(--border)' }}>
              <div className="text-5xl mb-4">📄</div>
              <h3 className="font-syne font-bold text-xl mb-2">No notes uploaded yet</h3>
              <p className="text-sm mb-5" style={{ color: 'var(--text2)' }}>Upload your notes or a textbook to get started</p>
              <button onClick={() => router.push('/setup')}
                className="px-8 py-3 rounded-xl font-syne font-bold text-sm text-white"
                style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent2))' }}>
                Upload Notes
              </button>
            </div>
          )}

          {curriculum && (
            <>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-syne font-bold text-xl">📚 {curriculum.subject}</h2>
                <span className="text-sm font-mono px-3 py-1 rounded-full"
                  style={{ background: 'rgba(108,99,255,0.15)', color: 'var(--accent)' }}>
                  {curriculum.totalLessons} lessons · ~{curriculum.estimatedHours}h
                </span>
              </div>

              {dbLessons.length === 0 && (
                <div className="p-4 rounded-xl mb-4 text-sm text-center" style={{ background: 'rgba(255,209,102,0.1)', border: '1px solid rgba(255,209,102,0.3)', color: 'var(--gold)' }}>
                  ⏳ Loading lessons from server... please wait a moment then refresh
                </div>
              )}

              <div className="grid gap-3 mb-8">
                {(curriculum.lessons || []).map((l: any, i: number) => {
                  const dbLesson = dbLessons.find((x: any) => x.lesson_number === l.id);
                  const isDone = dbLesson?.progress?.completed;
                  const isCurrent = !isDone && i === (dbLessons.findIndex((x: any) => !x.progress?.completed));
                  const isReady = !!dbLesson;

                  return (
                    <div key={i}
                      onClick={() => handleLessonClick(l, i, isDone, isCurrent)}
                      className="p-5 rounded-2xl flex items-center gap-4 transition-all duration-200 cursor-pointer"
                      style={{
                        background: 'var(--card)',
                        border: `1px solid ${isCurrent ? 'var(--accent)' : 'var(--border)'}`,
                        opacity: !isDone && !isCurrent && i !== 0 ? 0.5 : 1,
                      }}
                      onMouseEnter={e => { if (isDone || isCurrent || i === 0) e.currentTarget.style.borderColor = 'var(--accent)'; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = isCurrent ? 'var(--accent)' : 'var(--border)'; }}>

                      <div className="w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-sm flex-shrink-0"
                        style={{
                          background: isDone ? 'rgba(0,212,170,0.2)' : isCurrent ? 'rgba(108,99,255,0.2)' : 'var(--bg3)',
                          color: isDone ? 'var(--accent3)' : isCurrent ? 'var(--accent)' : 'var(--text3)'
                        }}>
                        {isDone ? '✓' : i + 1}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-sm truncate">{l.title}</div>
                        <div className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>
                          {l.duration} min · {l.summary?.substring(0, 60)}...
                        </div>
                        {!isReady && (
                          <div className="text-xs mt-1" style={{ color: 'var(--gold)' }}>⏳ Loading...</div>
                        )}
                      </div>

                      <span className="text-xs px-2.5 py-1 rounded-full flex-shrink-0"
                        style={isDone
                          ? { background: 'rgba(0,212,170,0.15)', color: 'var(--accent3)' }
                          : isCurrent
                          ? { background: 'rgba(108,99,255,0.15)', color: 'var(--accent)' }
                          : { background: 'var(--bg3)', color: 'var(--text3)' }}>
                        {isDone ? '✓ Done' : isCurrent ? '▶ Current' : '🔒 Locked'}
                      </span>
                    </div>
                  );
                })}
              </div>

              {stats?.testResults?.length > 0 && (
                <>
                  <h2 className="font-syne font-bold text-xl mb-4">🏆 Recent Test Scores</h2>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {stats.testResults.map((r: any, i: number) => (
                      <div key={i} className="p-5 rounded-2xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                        <div className="text-xs mb-1" style={{ color: 'var(--text2)' }}>{r.lessons?.title || `Lesson ${i + 1}`}</div>
                        <div className="font-syne font-extrabold text-3xl"
                          style={{ color: r.score >= 80 ? 'var(--accent3)' : r.score >= 60 ? 'var(--gold)' : '#ff6b6b' }}>
                          {r.score}%
                        </div>
                        <div className="h-1 rounded-full mt-3" style={{ background: 'var(--bg3)' }}>
                          <div className="h-full rounded-full" style={{
                            width: `${r.score}%`,
                            background: r.score >= 80 ? 'var(--accent3)' : r.score >= 60 ? 'var(--gold)' : '#ff6b6b'
                          }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </AppLayout>
    </>
  );
}