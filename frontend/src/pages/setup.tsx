import { useState, useCallback } from 'react';
import { useRouter } from 'next/router';
import { useDropzone } from 'react-dropzone';
import { uploadDocument } from '../lib/api';
import { useAuth } from '../lib/auth';
import toast from 'react-hot-toast';
import Head from 'next/head';

const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const TIMES = [
  { label: 'Morning', sub: '6am – 12pm', icon: '🌅' },
  { label: 'Afternoon', sub: '12pm – 5pm', icon: '☀️' },
  { label: 'Evening', sub: '5pm – 9pm', icon: '🌆' },
  { label: 'Night', sub: '9pm – 12am', icon: '🌙' },
];
const LEVELS = [
  { label: 'Beginner', icon: '🌱' },
  { label: 'Intermediate', icon: '🔥' },
  { label: 'Advanced', icon: '⚡' },
];

const ANALYZE_STEPS = [
  'Reading and extracting document content...',
  'Identifying topics and subtopics...',
  'Dividing content into lesson segments...',
  'Generating teaching scripts with examples...',
  'Building your personalized timetable...',
  'Preparing test questions per lesson...',
];

export default function SetupPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [step, setStep] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeStep, setAnalyzeStep] = useState(0);
  const [analyzeProgress, setAnalyzeProgress] = useState(0);

  const [file, setFile] = useState<File | null>(null);
  const [days, setDays] = useState<string[]>(['Mon', 'Wed', 'Fri']);
  const [time, setTime] = useState('Morning');
  const [duration, setDuration] = useState(60);
  const [level, setLevel] = useState('Intermediate');

  const onDrop = useCallback((accepted: File[]) => {
    if (accepted[0]) setFile(accepted[0]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'], 'text/plain': ['.txt'] },
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024,
  });

  const runAnalysis = async () => {
    if (!file) { toast.error('Please upload a file first'); return; }
    if (!user) { router.push('/login'); return; }

    setAnalyzing(true);
    // Animate analysis steps
    for (let i = 0; i < ANALYZE_STEPS.length; i++) {
      setAnalyzeStep(i);
      setAnalyzeProgress(Math.round(((i + 1) / ANALYZE_STEPS.length) * 100));
      await new Promise(r => setTimeout(r, 900 + Math.random() * 400));
    }

    try {
      const formData = new FormData();
      formData.append('document', file);
      formData.append('level', level);
      formData.append('preferences', JSON.stringify({ studyDays: days, preferredTime: time, sessionMinutes: duration }));
      const result = await uploadDocument(formData);
      localStorage.setItem('edumind_current_doc', result.document.id);
      localStorage.setItem('edumind_curriculum', JSON.stringify(result.curriculum));
      toast.success('🎉 Your curriculum is ready!');
      router.push('/dashboard');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to process document');
      setAnalyzing(false);
    }
  };

  const cardStyle = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '20px', padding: '32px' };

  if (analyzing) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <div className="text-center max-w-md w-full px-5">
          <div className="text-7xl mb-6 animate-float">🧠</div>
          <h2 className="font-syne font-extrabold text-3xl mb-3">Analyzing Your Notes</h2>
          <p className="mb-8 text-sm" style={{ color: 'var(--text2)' }}>Our AI is reading, understanding, and building your personalized curriculum</p>

          <div className="h-1.5 rounded-full mb-3" style={{ background: 'var(--bg3)' }}>
            <div className="h-full rounded-full transition-all duration-500"
              style={{ width: `${analyzeProgress}%`, background: 'linear-gradient(90deg, var(--accent), var(--accent2))' }} />
          </div>
          <p className="text-sm font-mono mb-8" style={{ color: 'var(--text2)' }}>{ANALYZE_STEPS[analyzeStep]}</p>

          <div className="text-left rounded-2xl p-5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
            {ANALYZE_STEPS.map((s, i) => (
              <div key={i} className="flex items-center gap-3 py-2.5 border-b last:border-b-0 text-sm"
                style={{ borderColor: 'var(--border)' }}>
                <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs flex-shrink-0 font-mono"
                  style={i < analyzeStep
                    ? { background: 'rgba(0,212,170,0.2)', color: 'var(--accent3)' }
                    : i === analyzeStep
                    ? { background: 'rgba(108,99,255,0.2)', color: 'var(--accent)' }
                    : { background: 'var(--bg3)', color: 'var(--text3)' }}>
                  {i < analyzeStep ? '✓' : i === analyzeStep ? '↻' : '○'}
                </div>
                <span style={{ color: i <= analyzeStep ? 'var(--text)' : 'var(--text3)' }}>{s}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <Head><title>Setup — EduMind AI</title></Head>
      <div className="min-h-screen flex items-center justify-center px-5 py-10" style={{ background: 'var(--bg2)' }}>
        <div className="w-full max-w-lg">
          <div className="text-center mb-8">
            <div className="font-syne font-extrabold text-4xl mb-2">Let's Set You Up 🎓</div>
            <p className="text-sm" style={{ color: 'var(--text2)' }}>A few questions to personalize your learning experience</p>
          </div>

          {/* Step dots */}
          <div className="flex gap-2 justify-center mb-8">
            {[0,1,2,3].map(i => (
              <div key={i} className="h-1 rounded-full transition-all duration-300"
                style={{ width: i === step ? '32px' : '24px', background: i < step ? 'var(--accent3)' : i === step ? 'var(--accent)' : 'var(--border)' }} />
            ))}
          </div>

          <div style={cardStyle}>
            {/* ── STEP 0: Upload ── */}
            {step === 0 && (
              <div>
                <div className="text-xs font-mono mb-2 uppercase tracking-widest" style={{ color: 'var(--accent)' }}>Step 1 of 4</div>
                <h3 className="font-syne font-bold text-2xl mb-6">Upload your notes or textbook</h3>
                <div {...getRootProps()} className="rounded-2xl p-10 text-center cursor-pointer transition-all duration-300"
                  style={{ border: `2px dashed ${isDragActive ? 'var(--accent)' : 'var(--border)'}`, background: isDragActive ? 'rgba(108,99,255,0.05)' : 'transparent' }}>
                  <input {...getInputProps()} />
                  <div className="text-5xl mb-4">📄</div>
                  <div className="font-syne font-bold text-lg mb-1">Drop your file here</div>
                  <p className="text-sm mb-4" style={{ color: 'var(--text2)' }}>or click to browse your device</p>
                  <div className="flex gap-2 justify-center flex-wrap">
                    {['PDF', 'DOCX', 'TXT'].map(f => (
                      <span key={f} className="px-2.5 py-1 rounded-md text-xs font-mono"
                        style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text2)' }}>{f}</span>
                    ))}
                  </div>
                </div>
                {file && (
                  <div className="mt-4 p-4 rounded-xl flex items-center gap-3"
                    style={{ background: 'rgba(0,212,170,0.1)', border: '1px solid rgba(0,212,170,0.3)' }}>
                    <span className="text-2xl">✅</span>
                    <div>
                      <div className="font-medium text-sm">{file.name}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text2)' }}>{(file.size / 1024).toFixed(1)} KB</div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── STEP 1: Days & Time ── */}
            {step === 1 && (
              <div>
                <div className="text-xs font-mono mb-2 uppercase tracking-widest" style={{ color: 'var(--accent)' }}>Step 2 of 4</div>
                <h3 className="font-syne font-bold text-2xl mb-5">Which days can you study?</h3>
                <div className="grid grid-cols-7 gap-2 mb-7">
                  {DAYS.map(d => (
                    <button key={d} onClick={() => setDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d])}
                      className="py-3 rounded-xl text-xs font-semibold transition-all duration-200"
                      style={days.includes(d)
                        ? { background: 'rgba(108,99,255,0.2)', border: '1px solid var(--accent)', color: 'var(--accent)' }
                        : { background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text2)' }}>
                      {d}
                    </button>
                  ))}
                </div>
                <h3 className="font-syne font-bold text-xl mb-4">Preferred study time?</h3>
                <div className="grid grid-cols-2 gap-3">
                  {TIMES.map(t => (
                    <button key={t.label} onClick={() => setTime(t.label)}
                      className="p-4 rounded-xl flex items-center gap-3 transition-all duration-200 text-left"
                      style={time === t.label
                        ? { background: 'rgba(108,99,255,0.15)', border: '1px solid var(--accent)' }
                        : { background: 'var(--bg3)', border: '1px solid var(--border)' }}>
                      <span className="text-2xl">{t.icon}</span>
                      <div>
                        <div className="font-semibold text-sm">{t.label}</div>
                        <div className="text-xs" style={{ color: 'var(--text3)' }}>{t.sub}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ── STEP 2: Duration ── */}
            {step === 2 && (
              <div>
                <div className="text-xs font-mono mb-2 uppercase tracking-widest" style={{ color: 'var(--accent)' }}>Step 3 of 4</div>
                <h3 className="font-syne font-bold text-2xl mb-6">How long per session?</h3>
                <div className="text-center mb-4">
                  <span className="font-mono text-5xl font-medium" style={{ color: 'var(--accent)' }}>{duration}</span>
                  <span className="text-lg ml-2" style={{ color: 'var(--text2)' }}>minutes</span>
                </div>
                <input type="range" min={15} max={180} step={15} value={duration}
                  onChange={e => setDuration(Number(e.target.value))}
                  className="w-full mb-3" style={{ accentColor: 'var(--accent)' }} />
                <div className="flex justify-between text-xs" style={{ color: 'var(--text3)' }}>
                  <span>15 min</span><span>3 hours</span>
                </div>
                <div className="mt-6 p-4 rounded-xl text-sm" style={{ background: 'rgba(108,99,255,0.08)', border: '1px solid rgba(108,99,255,0.2)' }}>
                  💡 <strong>Tip:</strong> A break is automatically added every 25 minutes to keep your focus sharp.
                </div>
              </div>
            )}

            {/* ── STEP 3: Level ── */}
            {step === 3 && (
              <div>
                <div className="text-xs font-mono mb-2 uppercase tracking-widest" style={{ color: 'var(--accent)' }}>Step 4 of 4</div>
                <h3 className="font-syne font-bold text-2xl mb-6">Your current knowledge level?</h3>
                <div className="grid grid-cols-3 gap-3 mb-6">
                  {LEVELS.map(l => (
                    <button key={l.label} onClick={() => setLevel(l.label)}
                      className="p-5 rounded-xl text-center transition-all duration-200"
                      style={level === l.label
                        ? { background: 'rgba(108,99,255,0.15)', border: '1px solid var(--accent)' }
                        : { background: 'var(--bg3)', border: '1px solid var(--border)' }}>
                      <div className="text-3xl mb-2">{l.icon}</div>
                      <div className="font-semibold text-sm">{l.label}</div>
                    </button>
                  ))}
                </div>
                <div className="p-4 rounded-xl text-sm space-y-1" style={{ background: 'var(--bg3)', border: '1px solid var(--border)' }}>
                  <div className="font-semibold mb-2">📋 Summary</div>
                  <div style={{ color: 'var(--text2)' }}>📄 File: <strong style={{ color: 'var(--text)' }}>{file?.name}</strong></div>
                  <div style={{ color: 'var(--text2)' }}>📅 Days: <strong style={{ color: 'var(--text)' }}>{days.join(', ')}</strong></div>
                  <div style={{ color: 'var(--text2)' }}>🕐 Time: <strong style={{ color: 'var(--text)' }}>{time}</strong></div>
                  <div style={{ color: 'var(--text2)' }}>⏱ Session: <strong style={{ color: 'var(--text)' }}>{duration} min</strong></div>
                </div>
              </div>
            )}

            {/* Navigation */}
            <div className="flex gap-3 mt-6">
              <button onClick={() => step === 0 ? router.push('/') : setStep(s => s - 1)}
                className="flex-1 py-3.5 rounded-xl font-semibold text-sm transition-all duration-200"
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text2)' }}>
                ← {step === 0 ? 'Back' : 'Previous'}
              </button>
              <button onClick={() => step < 3 ? setStep(s => s + 1) : runAnalysis()}
                className="flex-1 py-3.5 rounded-xl font-syne font-bold text-sm text-white transition-all duration-300"
                style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent2))', boxShadow: '0 4px 20px rgba(108,99,255,0.3)' }}>
                {step < 3 ? 'Continue →' : '🚀 Start Learning'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
