import { useRouter } from 'next/router';
import { useAuth } from '../../lib/auth';
import { ReactNode, useState, useEffect } from 'react';
import toast from 'react-hot-toast';

interface Props {
  children: ReactNode;
  active: 'dashboard' | 'schedule' | 'lesson' | 'test';
}

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: '🏠', href: '/dashboard' },
  { id: 'schedule',  label: 'My Schedule', icon: '📅', href: '/schedule' },
  { id: 'lesson',    label: 'Current Lesson', icon: '🎥', href: null },
  { id: 'test',      label: 'Take Test', icon: '📝', href: null },
];

export default function AppLayout({ children, active }: Props) {
  const router = useRouter();
  const { user, logout } = useAuth();

  const [curriculum, setCurriculum] = useState<any>(null);
  const [docId, setDocId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem('edumind_curriculum');
    if (stored) setCurriculum(JSON.parse(stored));
    setDocId(localStorage.getItem('edumind_current_doc'));
  }, []);

  const handleNav = (item: typeof NAV[0]) => {
    if (item.href) { router.push(item.href); return; }
    if (!docId) { toast.error('Upload notes first to access this section'); return; }
    if (item.id === 'lesson') {
      const firstLesson = curriculum?.lessons?.[0]?.id || 1;
      router.push(`/lesson/${docId}/${firstLesson}`);
    } else if (item.id === 'test') {
      const firstLesson = curriculum?.lessons?.[0]?.id || 1;
      router.push(`/test/${docId}/${firstLesson}`);
    }
  };

  const completedCount = 0;
  const totalLessons = mounted ? (curriculum?.lessons?.length || 0) : 0;
  const progressPct = totalLessons ? Math.round((completedCount / totalLessons) * 100) : 0;

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
      <aside className="w-64 flex flex-col flex-shrink-0 sticky top-0 h-screen overflow-y-auto"
        style={{ background: 'var(--bg2)', borderRight: '1px solid var(--border)' }}>

        <div className="px-5 py-5" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="font-syne font-extrabold text-xl">
            Edu<span style={{ color: 'var(--accent)' }}>Mind</span>
          </div>
          <div className="text-xs font-mono mt-0.5" style={{ color: 'var(--text3)' }}>AI Virtual Instructor</div>
        </div>

        {mounted && curriculum?.subject && (
          <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
            <div className="text-xs font-mono uppercase tracking-widest mb-1.5" style={{ color: 'var(--text3)' }}>Current Subject</div>
            <div className="font-syne font-bold text-sm mb-2 truncate">{curriculum.subject}</div>
            <div className="h-1 rounded-full overflow-hidden" style={{ background: 'var(--bg3)' }}>
              <div className="h-full rounded-full"
                style={{ width: `${progressPct}%`, background: 'linear-gradient(90deg, var(--accent), var(--accent2))' }} />
            </div>
            <div className="text-xs mt-1.5" style={{ color: 'var(--text2)' }}>
              {completedCount} of {totalLessons} lessons complete
            </div>
          </div>
        )}

        <nav className="px-3 py-3 flex-1">
          <div className="text-xs font-mono uppercase tracking-widest px-2 py-1 mb-1" style={{ color: 'var(--text3)' }}>
            Navigation
          </div>
          {NAV.map(item => (
            <button key={item.id} onClick={() => handleNav(item)}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 mb-1 text-left"
              style={active === item.id
                ? { background: 'rgba(108,99,255,0.15)', color: 'var(--accent)' }
                : { background: 'transparent', color: 'var(--text2)' }}
              onMouseEnter={e => { if (active !== item.id) e.currentTarget.style.background = 'var(--bg3)'; }}
              onMouseLeave={e => { if (active !== item.id) e.currentTarget.style.background = 'transparent'; }}>
              <span className="text-base w-5 text-center">{item.icon}</span>
              {item.label}
            </button>
          ))}

          {mounted && curriculum?.lessons?.length > 0 && (
            <>
              <div className="text-xs font-mono uppercase tracking-widest px-2 py-1 mt-4 mb-1" style={{ color: 'var(--text3)' }}>
                Lessons
              </div>
              {curriculum.lessons.map((l: any, i: number) => {
                const isDone = i < completedCount;
                const isCurrent = i === completedCount;
                const isLocked = !isDone && !isCurrent && i !== 0;

                return (
                  <button key={l.id}
                    onClick={() => {
                      if (isLocked) { toast.error('Complete previous lessons first'); return; }
                      if (docId) router.push(`/lesson/${docId}/${l.id}`);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl mb-1 transition-all duration-200"
                    style={{ background: 'transparent', opacity: isLocked ? 0.4 : 1, border: '1px solid transparent' }}
                    onMouseEnter={e => { if (!isLocked) e.currentTarget.style.background = 'var(--bg3)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}>
                    <div className="text-xs font-mono mb-0.5" style={{ color: 'var(--text3)' }}>LESSON {String(i + 1).padStart(2, '0')}</div>
                    <div className="text-xs font-medium truncate" style={{ color: 'var(--text)' }}>{l.title}</div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-xs" style={{ color: 'var(--text3)' }}>{l.duration} min</span>
                      <span className="text-xs" style={{ color: isDone ? 'var(--accent3)' : isCurrent ? 'var(--accent)' : 'var(--text3)' }}>
                        {isDone ? '✓ Done' : isCurrent ? '▶ Current' : '🔒'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </>
          )}
        </nav>

        <div className="px-4 py-4" style={{ borderTop: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent2))' }}>
              {mounted ? (user?.name?.[0] || '?') : '?'}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{mounted ? user?.name : ''}</div>
              <div className="text-xs truncate" style={{ color: 'var(--text3)' }}>{mounted ? user?.email : ''}</div>
            </div>
          </div>
          <button onClick={() => { logout(); router.push('/'); }}
            className="w-full py-2 rounded-lg text-xs font-medium transition-all"
            style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text2)' }}>
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {children}
      </main>
    </div>
  );
}