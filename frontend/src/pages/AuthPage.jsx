import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Lock, Mail, User as UserIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { loginUser, registerUser } from '../services/api';
import ProfViz from '../classroom/ProfViz';

export default function AuthPage() {
  const { setUser, health, language } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // login | register | forgot
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const backendUp = Boolean(health.backend);
  const isTa = language === 'ta';

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setInfo('');

    if (mode === 'forgot') {
      setInfo(
        'Password reset requires SMTP email delivery configured on the Spring Boot backend (POST /api/auth/forgot-password).'
      );
      return;
    }

    if (!email.includes('@') || password.length < 6) {
      setError('Please enter a valid email and a password of at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (backendUp) {
        const res =
          mode === 'register'
            ? await registerUser({ fullName: fullName.trim() || 'Student', email, password })
            : await loginUser({ email, password });
        setUser({ ...res.user, mode: 'SPRING_BOOT_JWT' });
      } else {
        // Transparent local demo session when Spring Boot backend is not running locally
        setUser({
          id: 0,
          fullName: mode === 'register' && fullName.trim() ? fullName.trim() : email.split('@')[0],
          email,
          role: 'STUDENT',
          mode: 'LOCAL_BROWSER_SESSION',
        });
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="paper-grid flex min-h-[calc(100vh-65px)] items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-board md:grid-cols-12">
        {/* Left Welcome Panel */}
        <div className="chalkboard-grid flex flex-col items-center justify-center p-8 text-center text-white md:col-span-5">
          <ProfViz emotion="happy" size={140} language={language} />
          <h2 className="mt-4 text-2xl font-extrabold">
            {isTa ? 'வகுப்பறைக்கு வருக!' : 'Welcome to Class!'}
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            {isTa
              ? 'உங்கள் Java நிரல்களை அனிமேஷன் மூலம் புரிந்துகொண்டு கற்க தொடங்குங்கள்.'
              : 'Save your lessons, revisit execution traces, and ask Prof. Viz doubts anytime.'}
          </p>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 md:col-span-7">
          <div className="mb-6 flex gap-2 rounded-xl bg-canvas p-1">
            {[
              { id: 'login', label: isTa ? 'உள்நுழை' : 'Sign In' },
              { id: 'register', label: isTa ? 'பதிவு செய்' : 'Create Account' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setError('');
                  setInfo('');
                }}
                className={`flex-1 rounded-lg py-2 text-sm font-bold transition ${
                  mode === tab.id ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500 hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {!backendUp && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>Spring Boot backend (:8080) is offline</strong> (JDK/Maven not installed locally).
                Signing in here starts a clearly labelled <strong>local browser session</strong> so you can
                test the live Python Execution Engine &amp; AI Teacher Classroom right away.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Full Name</label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Kavya Raman"
                    className="w-full rounded-xl border border-ink/15 bg-canvas/40 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-primary-500 focus:bg-white"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="w-full rounded-xl border border-ink/15 bg-canvas/40 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-primary-500 focus:bg-white"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-ink/15 bg-canvas/40 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-primary-500 focus:bg-white"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            {info && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-primary-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-primary-700 disabled:opacity-60"
            >
              {loading
                ? 'Please wait...'
                : mode === 'register'
                ? 'Create Student Account'
                : mode === 'forgot'
                ? 'Send Reset Link'
                : 'Sign In to Dashboard'}
            </button>

            {mode === 'login' && (
              <button
                type="button"
                onClick={() => setMode('forgot')}
                className="w-full text-center text-xs font-semibold text-primary-600 hover:underline"
              >
                Forgot password?
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
