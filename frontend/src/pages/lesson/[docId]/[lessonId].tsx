import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../../../lib/auth';
import { askQuestion, saveProgress } from '../../../lib/api';
import API from '../../../lib/api';
import AppLayout from '../../../components/ui/AppLayout';
import Head from 'next/head';
import toast from 'react-hot-toast';

interface ScriptBlock { blockId: number; type: string; text: string; durationSeconds: number; }
interface LessonData {
  id: string; title: string; duration: number; summary: string;
  keyPoints: string[]; topics: string[]; status: string;
  media_status: string; script: { scriptBlocks: ScriptBlock[]; totalDuration: number } | null;
  audio_url: string | null; video_url: string | null;
}

const FALLBACK_LINES = [
  'Welcome! Your lesson is being prepared. The AI instructor will begin shortly...',
  'Generating a personalized teaching script based on your uploaded notes...',
  'Real-world examples and analogies are being crafted for this topic...',
  'Your lesson is almost ready — thank you for your patience!',
];

export default function LessonPage() {
  const router = useRouter();
  const { docId, lessonId } = router.query as { docId: string; lessonId: string };
  const { user } = useAuth();

  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [mediaStatus, setMediaStatus] = useState<string>('pending');
  const [scriptBlocks, setScriptBlocks] = useState<ScriptBlock[]>([]);
  const [currentBlock, setCurrentBlock] = useState(0);
  const [mounted, setMounted] = useState(false);

  const [playing, setPlaying] = useState(false);
  const [videoTime, setVideoTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(1680);
  const [progress, setProgress] = useState(0);

  const [breakActive, setBreakActive] = useState(false);
  const [breakSecs, setBreakSecs] = useState(300);

  const [qaOpen, setQaOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [qaLoading, setQaLoading] = useState(false);
  const [qaHistory, setQaHistory] = useState<{ q: string; a: string }[]>([]);

  const videoRef = useRef<NodeJS.Timeout>();
  const breakRef = useRef<NodeJS.Timeout>();
  const pollRef = useRef<NodeJS.Timeout>();

  const [curriculum, setCurriculum] = useState<any>({});

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem('edumind_curriculum');
    if (stored) setCurriculum(JSON.parse(stored));
  }, []);

  const fetchLesson = useCallback(async () => {
    if (!lessonId) return;
    try {
      const { data } = await API.get(`/api/lessons/single/${lessonId}`);
      const l: LessonData = {
        ...data.lesson,
        keyPoints: safeJson(data.lesson.key_points, []),
        topics: safeJson(data.lesson.topics, []),
        script: safeJson(data.lesson.script, null),
      };
      setLesson(l);
      setMediaStatus(l.media_status || 'pending');
      if (l.script?.scriptBlocks?.length) {
        setScriptBlocks(l.script.scriptBlocks);
        setVideoDuration(l.script.totalDuration || 1680);
      }
    } catch {
      const cl = curriculum?.lessons?.find((x: any) => x.id === Number(lessonId));
      if (cl) setLesson({
        id: lessonId, title: cl.title, duration: cl.duration,
        summary: cl.summary, keyPoints: cl.keyPoints || [],
        topics: cl.topics || [], status: 'unlocked',
        media_status: 'pending', script: null, audio_url: null, video_url: null
      });
    }
  }, [lessonId, curriculum]);

  useEffect(() => { fetchLesson(); }, [fetchLesson]);

  useEffect(() => {
    if (!lessonId || !lesson) return;
    if (mediaStatus === 'pending' || mediaStatus === 'error') {
      API.post(`/api/lessons/${lessonId}/prepare`).catch(() => {});
    }
  }, [lessonId, lesson, mediaStatus]);

  useEffect(() => {
    if (mediaStatus === 'ready' || mediaStatus === 'script_only') return;
    if (!lessonId) return;
    let pollCount = 0;
    clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      pollCount++;
      if (pollCount > 20) { clearInterval(pollRef.current); return; }
      try {
        const { data } = await API.get(`/api/lessons/single/${lessonId}`);
        const newStatus = data.lesson?.media_status;
        setMediaStatus(newStatus);
        if (data.lesson?.script) {
          const parsed = safeJson(data.lesson.script, null);
          if (parsed?.scriptBlocks) {
            setScriptBlocks(parsed.scriptBlocks);
            setVideoDuration(parsed.totalDuration || 1680);
          }
        }
        if (newStatus === 'ready' || newStatus === 'script_only') {
          clearInterval(pollRef.current);
          toast.success('Your lesson is ready!');
        }
      } catch {}
    }, 30000);
    return () => clearInterval(pollRef.current);
  }, [lessonId, mediaStatus]);

  useEffect(() => {
    if (playing && !breakActive) {
      videoRef.current = setInterval(() => {
        setVideoTime(t => {
          const next = t + 1;
          if (next >= videoDuration) { setPlaying(false); return t; }
          if (next > 0 && next % 1500 === 0) startBreak();
          if (scriptBlocks.length > 0) {
            let elapsed = 0;
            for (let i = 0; i < scriptBlocks.length; i++) {
              elapsed += scriptBlocks[i].durationSeconds;
              if (next <= elapsed) { setCurrentBlock(i); break; }
            }
          }
          setProgress(Math.round((next / videoDuration) * 100));
          if (next % 30 === 0 && docId && lessonId) {
            saveProgress(lessonId, { watchedSeconds: next, completed: false, documentId: docId }).catch(() => {});
          }
          return next;
        });
      }, 1000);
    }
    return () => clearInterval(videoRef.current);
  }, [playing, breakActive, videoDuration, scriptBlocks]);

  useEffect(() => {
    if (breakActive) {
      breakRef.current = setInterval(() => {
        setBreakSecs(s => { if (s <= 1) { endBreak(); return 300; } return s - 1; });
      }, 1000);
    }
    return () => clearInterval(breakRef.current);
  }, [breakActive]);

  const startBreak = () => {
    setPlaying(false); setBreakActive(true); setBreakSecs(300);
    toast('Break time! You have earned it.', { icon: '☕' });
  };
  const endBreak = () => {
    clearInterval(breakRef.current); setBreakActive(false);
    toast.success('Welcome back!');
  };

  const handleComplete = async () => {
    if (!docId || !lessonId) return;
    try {
      await saveProgress(lessonId, { watchedSeconds: videoDuration, completed: true, documentId: docId });
      toast.success('Lesson complete! Next lesson unlocked.');
      router.push(`/test/${docId}/${lessonId}`);
    } catch { toast.error('Could not save progress'); }
  };

  const handleRaiseHand = () => {
    setPlaying(false); setQaOpen(true); setAnswer(''); setQuestion('');
  };

  const handleAsk = async () => {
    if (!question.trim()) return;
    setQaLoading(true);
    try {
      const res = await askQuestion({
        question,
        lessonId: lessonId || '',
        lessonTitle: lesson?.title || 'Current Lesson',
        subject: curriculum?.subject || 'General',
        conversationHistory: qaHistory.flatMap(h => [
          { role: 'user', content: h.q },
          { role: 'assistant', content: h.a }
        ])
      });
      setAnswer(res.answer);
      setQaHistory(h => [...h, { q: question, a: res.answer }]);
    } catch { toast.error('Could not reach Prof. Maya'); }
    finally { setQaLoading(false); }
  };

  const closeQa = () => {
    setQaOpen(false);
    if (answer) toast.success('Prof. Maya: "Great question! Now, where were we..."');
  };

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const currentText = scriptBlocks[currentBlock]?.text ||
    FALLBACK_LINES[Math.floor(Date.now() / 8000) % FALLBACK_LINES.length];
  const isPreparing = mediaStatus === 'pending' || mediaStatus === 'processing' || mediaStatus === 'rendering';
  const lessonTitle = mounted ? (lesson?.title || 'Lesson') : 'Lesson';

  return (
    <>
      <Head><title>{`${lessonTitle} — EduMind AI`}</title></Head>
      <AppLayout active="lesson">
        <div className="flex flex-col flex-1 overflow-hidden">

          <div className="flex items-center gap-4 px-7 py-4 flex-shrink-0"
            style={{ background: 'var(--bg2)', borderBottom: '1px solid var(--border)' }}>
            <button onClick={() => router.push('/dashboard')}
              className="px-3 py-2 rounded-lg text-sm"
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text2)' }}>
              Dashboard
            </button>
            <div className="flex-1 min-w-0">
              <div className="font-syne font-bold text-lg truncate">
                {mounted ? lesson?.title : 'Loading...'}
              </div>
              <div className="flex items-center gap-3 mt-0.5">
                <span className="text-xs" style={{ color: 'var(--text2)' }}>
                  {mounted ? curriculum?.subject : ''} · {lesson?.duration} min
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full font-mono"
                  style={isPreparing
                    ? { background: 'rgba(255,209,102,0.15)', color: 'var(--gold)' }
                    : mediaStatus === 'ready'
                    ? { background: 'rgba(0,212,170,0.15)', color: 'var(--accent3)' }
                    : { background: 'rgba(108,99,255,0.15)', color: 'var(--accent)' }}>
                  {isPreparing ? '⏳ Preparing lesson...' : mediaStatus === 'ready' ? '✅ Video ready' : '📄 Script ready'}
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={startBreak}
                className="px-3 py-2 rounded-lg text-sm"
                style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text2)' }}>
                Break
              </button>
              <button onClick={() => router.push(`/test/${docId}/${lessonId}`)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
                style={{ background: 'var(--accent)' }}>
                Take Test
              </button>
            </div>
          </div>

          <div className="flex gap-5 p-6 flex-1 overflow-hidden">
            <div className="flex flex-col gap-4 flex-1 min-w-0">
              <div className="rounded-2xl overflow-hidden relative"
                style={{ background: '#000', border: '1px solid var(--border)', aspectRatio: '16/9' }}>

                {mounted && lesson?.video_url ? (
                  <video src={lesson.video_url} className="w-full h-full object-cover" controls />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center"
                    style={{ background: 'linear-gradient(135deg, #0d0d1a, #1a0d2e)' }}>
                    <div className="absolute inset-0"
                      style={{ background: 'radial-gradient(ellipse at center, rgba(108,99,255,0.2) 0%, transparent 70%)' }} />
                    {breakActive ? (
                      <div className="relative z-10 text-center">
                        <div className="text-7xl mb-4">☕</div>
                        <div className="font-syne font-bold text-2xl mb-2">Break Time!</div>
                        <div className="font-mono text-5xl mb-4" style={{ color: 'var(--accent3)' }}>
                          {fmt(breakSecs)}
                        </div>
                        <p className="text-sm mb-5" style={{ color: 'rgba(255,255,255,0.6)' }}>Rest your mind</p>
                        <button onClick={endBreak}
                          className="px-6 py-3 rounded-xl font-semibold text-sm text-white"
                          style={{ background: 'var(--accent)' }}>
                          Skip Break
                        </button>
                      </div>
                    ) : (
                      <div className="relative z-10 text-center">
                        <div className="relative inline-block mb-4">
                          <div className="w-28 h-28 rounded-full flex items-center justify-center text-5xl mx-auto"
                            style={{ background: 'linear-gradient(135deg,var(--accent),var(--accent2))', boxShadow: '0 0 40px rgba(108,99,255,0.5)' }}>
                            👩‍🏫
                            {playing && (
                              <div className="absolute inset-0 rounded-full border-2 border-purple-400 avatar-ring" />
                            )}
                          </div>
                        </div>
                        <div className="font-syne font-bold text-xl mb-1">Prof. Maya</div>
                        <div className="text-sm mb-4" style={{ color: 'rgba(255,255,255,0.6)' }}>
                          {isPreparing ? 'Preparing your lesson...' : 'AI Virtual Instructor'}
                        </div>
                        <div className="flex gap-1 justify-center items-end h-6">
                          {[8, 16, 24, 16, 8].map((h, i) => (
                            <div key={i} className="w-1 rounded-sm speak-bar"
                              style={{
                                height: `${h}px`,
                                background: 'var(--accent)',
                                animationPlayState: playing ? 'running' : 'paused'
                              }} />
                          ))}
                        </div>
                        {isPreparing && (
                          <div className="mt-4 text-xs font-mono px-4 py-2 rounded-full"
                            style={{ background: 'rgba(255,209,102,0.15)', color: 'var(--gold)' }}>
                            Generating script and voice...
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {!breakActive && !lesson?.video_url && (
                  <div className="absolute bottom-0 left-0 right-0 px-4 py-3 flex items-center gap-3"
                    style={{ background: 'linear-gradient(transparent, rgba(0,0,0,0.85))' }}>
                    <button onClick={() => setPlaying(p => !p)}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-sm flex-shrink-0"
                      style={{ background: 'var(--accent)' }}>
                      {playing ? '⏸' : '▶'}
                    </button>
                    <button onClick={() => setVideoTime(t => Math.max(0, t - 10))}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-sm flex-shrink-0"
                      style={{ background: 'rgba(255,255,255,0.15)' }}>
                      ⏪
                    </button>
                    <div className="flex-1 h-1.5 rounded-full cursor-pointer"
                      style={{ background: 'rgba(255,255,255,0.2)' }}
                      onClick={e => {
                        const r = e.currentTarget.getBoundingClientRect();
                        setVideoTime(Math.floor(((e.clientX - r.left) / r.width) * videoDuration));
                      }}>
                      <div className="h-full rounded-full transition-all"
                        style={{ width: `${(videoTime / videoDuration) * 100}%`, background: 'var(--accent)' }} />
                    </div>
                    <span className="text-xs font-mono flex-shrink-0" style={{ color: 'rgba(255,255,255,0.7)' }}>
                      {fmt(videoTime)} / {fmt(videoDuration)}
                    </span>
                    <button onClick={handleRaiseHand}
                      className="px-4 py-2 rounded-full font-bold text-sm flex items-center gap-2 flex-shrink-0"
                      style={{ background: 'linear-gradient(135deg,var(--gold),#ff9f43)', color: '#000' }}>
                      ✋ Raise Hand
                    </button>
                  </div>
                )}
              </div>

              <div className="p-5 rounded-2xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <div className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: 'var(--text3)' }}>
                  Live Transcript
                </div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text2)' }}>
                  <span className="font-semibold" style={{ color: 'var(--accent)' }}>Prof. Maya: </span>
                  {mounted ? `"${currentText}"` : ''}
                </p>
              </div>

              {progress >= 90 && (
                <button onClick={handleComplete}
                  className="w-full py-4 rounded-xl font-syne font-bold text-base text-white"
                  style={{ background: 'linear-gradient(135deg, var(--accent3), #00a884)' }}>
                  Mark Complete and Take Test
                </button>
              )}
            </div>

            <div className="w-72 flex flex-col gap-4 flex-shrink-0 overflow-y-auto">
              <div className="p-5 rounded-2xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <div className="font-syne font-bold text-sm mb-4">Lesson Progress</div>
                <div className="flex justify-between text-sm mb-2">
                  <span style={{ color: 'var(--text2)' }}>Progress</span>
                  <span style={{ color: 'var(--accent)' }}>{progress}%</span>
                </div>
                <div className="h-1.5 rounded-full mb-3" style={{ background: 'var(--bg3)' }}>
                  <div className="h-full rounded-full transition-all"
                    style={{ width: `${progress}%`, background: 'var(--accent3)' }} />
                </div>
                <div className="text-xs" style={{ color: 'var(--text2)' }}>
                  Next break in <span style={{ color: 'var(--accent3)', fontWeight: 600 }}>
                    {Math.ceil((1500 - (videoTime % 1500)) / 60)} min
                  </span>
                </div>
              </div>

              <div className="p-5 rounded-2xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <div className="font-syne font-bold text-sm mb-4">Key Points</div>
                <div className="space-y-3">
                  {(lesson?.keyPoints?.length ? lesson.keyPoints : ['Loading key points...']).map((kp, i) => (
                    <div key={i} className="flex gap-2.5 text-sm leading-relaxed">
                      <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                        style={{ background: ['var(--accent)', 'var(--accent2)', 'var(--accent3)', 'var(--gold)'][i % 4] }} />
                      <span style={{ color: 'var(--text2)' }}>{kp}</span>
                    </div>
                  ))}
                </div>
              </div>

              {qaHistory.length > 0 && (
                <div className="p-5 rounded-2xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                  <div className="font-syne font-bold text-sm mb-4">My Questions ({qaHistory.length})</div>
                  <div className="space-y-3">
                    {qaHistory.map((qa, i) => (
                      <div key={i} className="text-xs border-b pb-2 last:border-b-0 last:pb-0"
                        style={{ borderColor: 'var(--border)' }}>
                        <div className="font-semibold mb-1" style={{ color: 'var(--text)' }}>
                          Q: {qa.q.substring(0, 55)}...
                        </div>
                        <div style={{ color: 'var(--accent3)' }}>Answered by Prof. Maya</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {qaOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-5"
            style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)' }}>
            <div className="w-full max-w-lg rounded-3xl p-8"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-12 h-12 rounded-full flex items-center justify-center text-xl"
                  style={{ background: 'linear-gradient(135deg,var(--accent),var(--accent2))' }}>
                  👩‍🏫
                </div>
                <div>
                  <div className="font-syne font-bold">Prof. jerry</div>
                  <div className="text-xs" style={{ color: 'var(--gold)' }}>Lesson paused — ask away!</div>
                </div>
              </div>
              <h3 className="font-syne font-extrabold text-xl mb-1">Ask your question</h3>
              <p className="text-sm mb-5" style={{ color: 'var(--text2)' }}>
                I will answer and we will pick up right where we left off.
              </p>
              {answer && (
                <div className="p-4 rounded-xl mb-4"
                  style={{ background: 'rgba(108,99,255,0.1)', border: '1px solid rgba(108,99,255,0.3)' }}>
                  <div className="text-xs font-mono uppercase tracking-wider mb-2" style={{ color: 'var(--accent)' }}>
                    Prof. Maya
                  </div>
                  <p className="text-sm leading-relaxed">{answer}</p>
                </div>
              )}
              <textarea value={question} onChange={e => setQuestion(e.target.value)}
                placeholder="e.g. Can you explain that again with a different example?"
                rows={3} className="w-full rounded-xl p-3.5 text-sm resize-none outline-none mb-4"
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', fontFamily: 'DM Sans, sans-serif' }}
                onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
                onBlur={e => (e.target.style.borderColor = 'var(--border)')} />
              <div className="flex gap-3">
                <button onClick={closeQa}
                  className="flex-1 py-3 rounded-xl font-semibold text-sm"
                  style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text2)' }}>
                  {answer ? 'Resume Lesson' : 'Cancel'}
                </button>
                <button onClick={handleAsk} disabled={qaLoading || !question.trim()}
                  className="flex-1 py-3 rounded-xl font-syne font-bold text-sm text-white"
                  style={{ background: 'linear-gradient(135deg,var(--accent),var(--accent2))', opacity: qaLoading || !question.trim() ? 0.6 : 1 }}>
                  {qaLoading ? 'Thinking...' : 'Ask Prof. Maya'}
                </button>
              </div>
            </div>
          </div>
        )}
      </AppLayout>
    </>
  );
}

function safeJson(val: any, fallback: any) {
  if (!val) return fallback;
  if (typeof val === 'object') return val;
  try { return JSON.parse(val); } catch { return fallback; }
}