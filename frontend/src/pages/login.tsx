import { useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../lib/auth';
import toast from 'react-hot-toast';
import Head from 'next/head';

export default function LoginPage() {
  const router = useRouter();
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handle = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
        toast.success('Welcome back! 🎓');
      } else {
        await register(form.name, form.email, form.password);
        toast.success('Account created! Let\'s start learning 🚀');
      }
      router.push('/dashboard');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)',
    borderRadius: '12px', padding: '13px 16px', color: 'var(--text)',
    fontSize: '15px', fontFamily: 'DM Sans, sans-serif', outline: 'none',
    transition: 'border-color 0.2s',
  };

  return (
    <>
      <Head><title>{mode === 'login' ? 'Sign In' : 'Register'} — EduMind AI</title></Head>
      <div className="min-h-screen flex items-center justify-center px-5"
        style={{ background: 'var(--bg)' }}>
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="font-syne font-extrabold text-3xl mb-1">
              Edu<span style={{ color: 'var(--accent)' }}>Mind</span>
            </div>
            <div className="text-sm font-mono" style={{ color: 'var(--text3)' }}>AI Virtual Instructor</div>
          </div>

          {/* Card */}
          <div className="p-8 rounded-2xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
            {/* Toggle */}
            <div className="flex gap-1 p-1 rounded-xl mb-7" style={{ background: 'var(--bg3)' }}>
              {(['login', 'register'] as const).map(m => (
                <button key={m} onClick={() => setMode(m)}
                  className="flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 capitalize"
                  style={mode === m
                    ? { background: 'var(--accent)', color: '#fff' }
                    : { background: 'transparent', color: 'var(--text2)' }}>
                  {m === 'login' ? 'Sign In' : 'Register'}
                </button>
              ))}
            </div>

            <form onSubmit={handle} className="flex flex-col gap-4">
              {mode === 'register' && (
                <input style={inputStyle} placeholder="Your full name" value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
                  onBlur={e => (e.target.style.borderColor = 'var(--border)')} />
              )}
              <input style={inputStyle} type="email" placeholder="Email address" value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
                onBlur={e => (e.target.style.borderColor = 'var(--border)')} />
              <input style={inputStyle} type="password" placeholder="Password" value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
                onBlur={e => (e.target.style.borderColor = 'var(--border)')} />

              <button type="submit" disabled={loading}
                className="w-full py-4 rounded-xl font-syne font-bold text-base text-white transition-all duration-300 mt-2"
                style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent2))', opacity: loading ? 0.7 : 1 }}>
                {loading ? '⏳ Please wait...' : mode === 'login' ? '→ Sign In' : '→ Create Account'}
              </button>
            </form>
          </div>

          <p className="text-center mt-5 text-sm" style={{ color: 'var(--text2)' }}>
            <button onClick={() => router.push('/')} style={{ color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer' }}>
              ← Back to home
            </button>
          </p>
        </div>
      </div>
    </>
  );
}
