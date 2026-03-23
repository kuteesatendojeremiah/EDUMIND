import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../../../lib/auth';
import { generateTest, submitTest } from '../../../lib/api';
import AppLayout from '../../../components/ui/AppLayout';
import Head from 'next/head';
import toast from 'react-hot-toast';

export default function TestPage() {
  const router = useRouter();
  const { docId, lessonId } = router.query as { docId: string; lessonId: string };
  const { user } = useAuth();

  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<number, any>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<any>(null);
  const [submitted, setSubmitted] = useState(false);
  const [mounted, setMounted] = useState(false);

  const [curriculum, setCurriculum] = useState<any>({});

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem('edumind_curriculum');
    if (stored) setCurriculum(JSON.parse(stored));
  }, []);

  const lesson = curriculum?.lessons?.find((l: any) => l.id === Number(lessonId)) || {
    title: 'Test', keyPoints: [], summary: ''
  };

  useEffect(() => {
    if (!lessonId || !mounted) return;
    setLoading(true);
    generateTest({
      lessonId,
      lessonTitle: lesson.title,
      lessonContent: lesson.summary || '',
      keyPoints: lesson.keyPoints || [],
      studentLevel: curriculum?.difficulty || 'Intermediate',
    })
      .then(d => { setQuestions(d.test?.questions || []); setLoading(false); })
      .catch(() => { toast.error('Failed to generate test'); setLoading(false); });
  }, [lessonId, mounted]);

  const selectAnswer = (qId: number, val: any) => {
    if (submitted) return;
    setAnswers(a => ({ ...a, [qId]: val }));
  };

  const handleSubmit = async () => {
    const unanswered = questions.filter(q => answers[q.id] === undefined || answers[q.id] === '');
    if (unanswered.length > 0) {
      toast.error(`Please answer all ${unanswered.length} remaining questions`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitTest({ lessonId, questions, studentAnswers: answers });
      setResults(res);
      setSubmitted(true);
    } catch {
      toast.error('Failed to submit test');
    } finally {
      setSubmitting(false);
    }
  };

  const optLetters = ['A', 'B', 'C', 'D'];
  const lessonTitle = mounted ? (lesson?.title || 'Test') : 'Test';

  return (
    <>
      <Head><title>{`${lessonTitle} Test — EduMind AI`}</title></Head>
      <AppLayout active="test">
        <div className="flex-1 overflow-y-auto p-7">
          <div className="max-w-2xl mx-auto">

            <div className="p-6 rounded-2xl mb-6" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
              <div className="flex items-center justify-between mb-1">
                <h1 className="font-syne font-extrabold text-2xl">
                  {mounted ? lesson.title : 'Loading...'} — Test
                </h1>
                <button onClick={() => router.back()}
                  className="text-sm px-3 py-1.5 rounded-lg"
                  style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text2)' }}>
                  Back
                </button>
              </div>
              <div className="flex gap-5 text-sm mt-3" style={{ color: 'var(--text2)' }}>
                <span>{questions.length} Questions</span>
                <span>No time limit</span>
                <span>Pass mark: 60%</span>
              </div>
            </div>

            {loading && (
              <div className="text-center py-20">
                <div className="text-5xl mb-4">🧠</div>
                <p className="font-syne font-bold text-lg">Prof. Maya is generating your test...</p>
                <p className="text-sm mt-2" style={{ color: 'var(--text2)' }}>Creating questions tailored to your lesson</p>
              </div>
            )}

            {!loading && !submitted && questions.map((q, qi) => (
              <div key={q.id} className="p-6 rounded-2xl mb-4" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <div className="text-xs font-mono uppercase tracking-widest mb-2" style={{ color: 'var(--text3)' }}>
                  Question {qi + 1} of {questions.length}
                </div>
                <p className="font-syne font-semibold text-base mb-5 leading-snug">{q.question}</p>

                {q.type === 'mcq' && (
                  <div className="space-y-2.5">
                    {q.options.map((opt: string, oi: number) => {
                      const letter = optLetters[oi];
                      const optVal = opt.replace(/^[A-D]\)\s*/, '');
                      const isSelected = answers[q.id] === letter;
                      return (
                        <button key={oi} onClick={() => selectAnswer(q.id, letter)}
                          className="w-full p-3.5 rounded-xl flex items-center gap-3 text-sm text-left transition-all duration-200"
                          style={isSelected
                            ? { background: 'rgba(108,99,255,0.15)', border: '1px solid var(--accent)', color: 'var(--accent)' }
                            : { background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)' }}>
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs flex-shrink-0"
                            style={{ background: isSelected ? 'var(--accent)' : 'var(--bg)', color: isSelected ? '#fff' : 'var(--text3)' }}>
                            {letter}
                          </div>
                          {optVal}
                        </button>
                      );
                    })}
                  </div>
                )}

                {q.type === 'truefalse' && (
                  <div className="grid grid-cols-2 gap-3">
                    {[true, false].map(v => (
                      <button key={String(v)} onClick={() => selectAnswer(q.id, v)}
                        className="p-4 rounded-xl font-semibold text-sm transition-all duration-200"
                        style={answers[q.id] === v
                          ? { background: 'rgba(108,99,255,0.15)', border: '1px solid var(--accent)', color: 'var(--accent)' }
                          : { background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)' }}>
                        {v ? 'True' : 'False'}
                      </button>
                    ))}
                  </div>
                )}

                {q.type === 'shortanswer' && (
                  <textarea rows={4} value={answers[q.id] || ''}
                    onChange={e => selectAnswer(q.id, e.target.value)}
                    placeholder="Write your answer here..."
                    className="w-full p-3.5 rounded-xl text-sm resize-none outline-none transition-all"
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', fontFamily: 'DM Sans, sans-serif' }}
                    onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
                    onBlur={e => (e.target.style.borderColor = 'var(--border)')} />
                )}
              </div>
            ))}

            {!loading && !submitted && (
              <button onClick={handleSubmit} disabled={submitting}
                className="w-full py-4 rounded-xl font-syne font-bold text-base text-white transition-all duration-300"
                style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent2))', opacity: submitting ? 0.7 : 1 }}>
                {submitting ? 'Grading your answers...' : 'Submit Test and Get Results'}
              </button>
            )}

            {submitted && results && (
              <div>
                <div className="p-8 rounded-2xl text-center mb-6"
                  style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                  <div className="text-6xl mb-3">
                    {results.score >= 80 ? '🏆' : results.score >= 60 ? '🎯' : '📚'}
                  </div>
                  <h2 className="font-syne font-extrabold text-2xl mb-1">
                    {results.passed ? (results.score >= 80 ? 'Excellent Work!' : 'Good Job!') : 'Keep Practicing!'}
                  </h2>
                  <div className="font-syne font-extrabold mt-3 mb-4"
                    style={{ fontSize: '64px', color: results.score >= 80 ? 'var(--accent3)' : results.score >= 60 ? 'var(--gold)' : '#ff6b6b' }}>
                    {results.score}%
                  </div>
                  <p className="text-sm mb-5" style={{ color: 'var(--text2)' }}>{results.message}</p>
                  <div className="grid grid-cols-3 gap-4 p-4 rounded-xl" style={{ background: 'var(--bg3)' }}>
                    <div className="text-center">
                      <div className="font-syne font-bold text-2xl" style={{ color: 'var(--accent3)' }}>
                        {results.corrections?.filter((c: any) => c.isCorrect).length}
                      </div>
                      <div className="text-xs mt-1" style={{ color: 'var(--text2)' }}>Correct</div>
                    </div>
                    <div className="text-center">
                      <div className="font-syne font-bold text-2xl" style={{ color: '#ff6b6b' }}>
                        {results.corrections?.filter((c: any) => !c.isCorrect).length}
                      </div>
                      <div className="text-xs mt-1" style={{ color: 'var(--text2)' }}>Wrong</div>
                    </div>
                    <div className="text-center">
                      <div className="font-syne font-bold text-2xl" style={{ color: 'var(--accent)' }}>
                        {results.grade}
                      </div>
                      <div className="text-xs mt-1" style={{ color: 'var(--text2)' }}>Grade</div>
                    </div>
                  </div>
                </div>

                <h2 className="font-syne font-bold text-xl mb-4">Question Review</h2>
                {results.corrections?.map((c: any, i: number) => (
                  <div key={i} className="p-5 rounded-2xl mb-3"
                    style={{ background: 'var(--card)', border: `1px solid ${c.isCorrect ? 'rgba(0,212,170,0.3)' : 'rgba(255,107,107,0.3)'}` }}>
                    <div className="flex gap-2 items-start mb-3">
                      <span className="text-lg flex-shrink-0">{c.isCorrect ? '✅' : '❌'}</span>
                      <p className="font-semibold text-sm">{c.question}</p>
                    </div>
                    {!c.isCorrect && (
                      <div className="text-xs mb-2 p-2 rounded-lg" style={{ background: 'rgba(255,107,107,0.1)' }}>
                        Your answer: <strong>{String(c.studentAnswer)}</strong>
                        &nbsp;&nbsp;·&nbsp;&nbsp;
                        Correct: <strong style={{ color: 'var(--accent3)' }}>{String(c.correctAnswer)}</strong>
                      </div>
                    )}
                    <p className="text-xs leading-relaxed p-3 rounded-lg"
                      style={{ background: c.isCorrect ? 'rgba(0,212,170,0.08)' : 'rgba(108,99,255,0.08)', color: 'var(--text2)' }}>
                      {c.explanation}
                    </p>
                  </div>
                ))}

                <div className="flex gap-3 mt-4">
                  <button onClick={() => router.push(`/lesson/${docId}/${lessonId}`)}
                    className="flex-1 py-4 rounded-xl font-syne font-bold text-sm"
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text2)' }}>
                    Replay Lesson
                  </button>
                  <button onClick={() => router.push('/dashboard')}
                    className="flex-1 py-4 rounded-xl font-syne font-bold text-sm text-white"
                    style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent2))' }}>
                    {results.passed ? 'Next Lesson' : 'Back to Dashboard'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </AppLayout>
    </>
  );
}