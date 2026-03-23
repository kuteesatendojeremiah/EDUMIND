import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { getSchedule } from '../lib/api';
import AppLayout from '../components/ui/AppLayout';
import { useRouter } from 'next/router';
import Head from 'next/head';
import toast from 'react-hot-toast';

export default function SchedulePage() {
  const { user } = useAuth();
  const router = useRouter();
  const [schedule, setSchedule] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const docId = localStorage.getItem('edumind_current_doc');
    if (!docId) { setLoading(false); return; }
    getSchedule(docId)
      .then(d => { setSchedule(d.schedule); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const statusStyle = (s: string) => {
    if (s === 'done') return { background: 'rgba(0,212,170,0.15)', color: 'var(--accent3)' };
    if (s === 'today') return { background: 'rgba(108,99,255,0.2)', color: 'var(--accent)' };
    return { background: 'var(--bg3)', color: 'var(--text3)' };
  };

  return (
    <>
      <Head><title>Schedule — EduMind AI</title></Head>
      <AppLayout active="schedule">
        <div className="flex-1 overflow-y-auto p-7">
          <div className="flex items-center justify-between mb-7">
            <div>
              <h1 className="font-syne font-extrabold text-3xl">📅 My Study Schedule</h1>
              {schedule && (
                <p className="text-sm mt-1" style={{ color: 'var(--text2)' }}>
                  {schedule.sessionsPerWeek} sessions/week · Est. completion: {schedule.estimatedCompletionDate}
                </p>
              )}
            </div>
            <button onClick={() => toast.success('Schedule exported!')}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-white"
              style={{ background: 'var(--accent)' }}>
              📤 Export PDF
            </button>
          </div>

          {loading && (
            <div className="text-center py-20">
              <div className="text-5xl mb-4 animate-float">📅</div>
              <p className="font-syne font-bold">Loading your schedule...</p>
            </div>
          )}

          {!loading && !schedule && (
            <div className="rounded-2xl p-10 text-center" style={{ background: 'var(--card)', border: '2px dashed var(--border)' }}>
              <div className="text-5xl mb-4">📅</div>
              <h3 className="font-syne font-bold text-xl mb-2">No schedule yet</h3>
              <p className="text-sm mb-5" style={{ color: 'var(--text2)' }}>Upload your notes first to generate a personalized schedule</p>
              <button onClick={() => router.push('/setup')}
                className="px-8 py-3 rounded-xl font-syne font-bold text-sm text-white"
                style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent2))' }}>
                Get Started
              </button>
            </div>
          )}

          {schedule && (
            <>
              {/* Stats */}
              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="p-4 rounded-xl text-center" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                  <div className="font-syne font-bold text-2xl" style={{ color: 'var(--accent)' }}>{schedule.totalWeeks}</div>
                  <div className="text-xs mt-1" style={{ color: 'var(--text2)' }}>Total Weeks</div>
                </div>
                <div className="p-4 rounded-xl text-center" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                  <div className="font-syne font-bold text-2xl" style={{ color: 'var(--accent3)' }}>{schedule.sessionsPerWeek}</div>
                  <div className="text-xs mt-1" style={{ color: 'var(--text2)' }}>Sessions/Week</div>
                </div>
                <div className="p-4 rounded-xl text-center" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                  <div className="font-syne font-bold text-2xl" style={{ color: 'var(--gold)' }}>{schedule.schedule?.length}</div>
                  <div className="text-xs mt-1" style={{ color: 'var(--text2)' }}>Total Sessions</div>
                </div>
              </div>

              {/* Table */}
              <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <div className="grid text-xs font-mono uppercase tracking-widest px-5 py-3"
                  style={{ gridTemplateColumns: '120px 1fr 90px 80px', background: 'var(--bg3)', borderBottom: '1px solid var(--border)', color: 'var(--text3)' }}>
                  <span>Date</span><span>Topic</span><span>Duration</span><span>Status</span>
                </div>
                {schedule.schedule?.map((s: any, i: number) => (
                  <div key={i} className="grid items-center px-5 py-4 transition-all duration-200"
                    style={{ gridTemplateColumns: '120px 1fr 90px 80px', borderBottom: i < schedule.schedule.length - 1 ? '1px solid var(--border)' : 'none' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg3)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                    <div>
                      <div className="text-sm font-semibold">{s.dayName}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text3)' }}>{s.date}</div>
                    </div>
                    <div>
                      <div className="text-sm">{s.lessonTitle}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>{s.time} · {s.type}</div>
                    </div>
                    <div className="text-sm font-mono" style={{ color: 'var(--text2)' }}>{s.duration} min</div>
                    <div>
                      <span className="text-xs px-2.5 py-1 rounded-full capitalize" style={statusStyle(s.status)}>
                        {s.status === 'done' ? '✓ Done' : s.status === 'today' ? '▶ Today' : 'Upcoming'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </AppLayout>
    </>
  );
}
