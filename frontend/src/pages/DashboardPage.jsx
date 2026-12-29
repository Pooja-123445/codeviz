import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  PlusCircle,
  Bookmark,
  CheckCircle2,
  Flame,
  AlertTriangle,
  ArrowRight,
  Clock,
  BookOpen,
  Award,
  Zap,
} from 'lucide-react';
import { ALL_BADGES, useApp } from '../context/AppContext';
import { SAMPLE_QUESTIONS } from '../data/sampleQuestions';

export default function DashboardPage() {
  const {
    user,
    language,
    history,
    savedLessons,
    setDraftQuestion,
    setDraftCode,
    setSelectedSampleId,
    health,
    gamification,
  } = useApp();
  const navigate = useNavigate();
  const isTa = language === 'ta';

  const completedCount = history.filter((h) => h.completed).length;

  function loadPractice(sample) {
    setSelectedSampleId(sample.id);
    setDraftQuestion(sample.title);
    setDraftCode(sample.code);
    navigate('/studio');
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Welcome Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-ink/10 bg-white p-6 shadow-soft">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-primary-600">
            {isTa ? 'மாணவர் டாஷ்போர்ட்' : 'Student Dashboard'}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">
            {isTa ? `வருக, ${user?.fullName || 'மாணவரே'}!` : `Welcome back, ${user?.fullName || 'Learner'}!`}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {user?.mode === 'LOCAL_BROWSER_SESSION'
              ? 'Local session (Spring Boot :8080 offline) · Live Execution & AI services connected when started.'
              : health.backend
              ? 'Connected to Spring Boot API + MySQL/H2.'
              : 'Pick any Java problem below to jump into the Animated Classroom.'}
          </p>
        </div>
        <Link
          to="/studio"
          className="inline-flex items-center gap-2 rounded-2xl bg-primary-600 px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-primary-700"
        >
          <PlusCircle className="h-4 w-4" />
          {isTa ? 'புதிய கோட் பகுப்பாய்வு' : 'New Code Analysis'}
        </Link>
      </div>

      {/* Key Metrics */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { icon: Zap, label: isTa ? 'மொத்த XP' : 'Total XP', value: `${gamification.xp} XP`, color: 'text-amber-600 bg-amber-50' },
          { icon: CheckCircle2, label: isTa ? 'முடித்த பாடங்கள்' : 'Completed Lessons', value: completedCount, color: 'text-emerald-600 bg-emerald-50' },
          { icon: Bookmark, label: isTa ? 'சேமித்த விளக்கங்கள்' : 'Saved Lessons', value: savedLessons.length, color: 'text-primary-600 bg-primary-50' },
          { icon: Flame, label: isTa ? 'கற்றல் தொடர்' : 'Learning Streak', value: `${gamification.streakDays} day${gamification.streakDays === 1 ? '' : 's'}`, color: 'text-rose-600 bg-rose-50' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
            <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${stat.color}`}>
              <stat.icon className="h-5 w-5" />
            </div>
            <p className="mt-3 text-2xl font-extrabold text-ink">{stat.value}</p>
            <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Gamified Badges & Rewards */}
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <Award className="h-5 w-5 text-amber-500" />
            {isTa ? 'பதக்கங்கள் & வெகுமதிகள்' : 'Badges & Achievements'}
          </h2>
          <span className="text-xs font-semibold text-slate-500">
            {gamification.badges.length} / {ALL_BADGES.length} unlocked
          </span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {ALL_BADGES.map((b) => {
            const unlocked = gamification.badges.includes(b.id);
            return (
              <div
                key={b.id}
                className={`rounded-xl border p-3.5 text-center transition ${
                  unlocked
                    ? 'border-amber-300 bg-amber-50/80 shadow-sm'
                    : 'border-ink/10 bg-canvas/40 opacity-50 grayscale'
                }`}
              >
                <span className="text-2xl">{b.icon}</span>
                <p className="mt-1.5 text-xs font-extrabold text-ink">{b.title}</p>
                <p className="mt-0.5 text-[10px] text-slate-600">{b.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Submissions & Weak Topics */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-ink/10 bg-white p-6 shadow-soft lg:col-span-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <BookOpen className="h-5 w-5 text-primary-600" />
            {isTa ? 'சமீபத்திய சமர்ப்பிப்புகள்' : 'Recent Submissions'}
          </h2>
          {history.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-ink/15 bg-canvas/50 p-8 text-center">
              <p className="text-sm font-medium text-slate-600">
                {isTa
                  ? 'இன்னும் எந்த Java கோடும் சமர்ப்பிக்கப்படவில்லை.'
                  : 'No submissions yet. Submit your first Java program to see your live execution trace!'}
              </p>
              <button
                type="button"
                onClick={() => loadPractice(SAMPLE_QUESTIONS[0])}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2 text-xs font-bold text-white"
              >
                Try "Find Max in Array" <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-ink/5">
              {history.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="text-sm font-bold text-ink">{item.question}</p>
                    <p className="text-xs text-slate-500">
                      {item.createdAt} · {item.steps} steps · {item.traceSource}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      item.completed
                        ? 'bg-emerald-100 text-emerald-800'
                        : item.compilationSuccess
                        ? 'bg-primary-100 text-primary-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {item.completed ? 'Completed' : item.compilationSuccess ? 'Analyzed' : 'Error'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-ink/10 bg-white p-6 shadow-soft">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            {isTa ? 'கவனிக்க வேண்டிய தலைப்புகள்' : 'Focus & Edge Cases'}
          </h2>
          <div className="mt-4 space-y-3 text-sm">
            {[
              { topic: 'Negative Array Edge Cases', tip: 'Avoid initializing max = 0 when negative numbers are possible.' },
              { topic: 'Loop Boundary (< vs <=)', tip: 'Remember array indices stop at length - 1.' },
              { topic: 'LIFO vs FIFO Order', tip: 'Practice Stack pop and Queue dequeue visually.' },
            ].map((w) => (
              <div key={w.topic} className="rounded-xl bg-amber-50/70 p-3.5 border border-amber-200/70">
                <p className="font-bold text-amber-900">{w.topic}</p>
                <p className="mt-0.5 text-xs text-amber-800/80">{w.tip}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Suggested Practice Questions */}
      <div className="mt-8">
        <h2 className="text-lg font-bold text-ink">
          {isTa ? 'பரிந்துரைக்கப்பட்ட பயிற்சி கேள்விகள்' : 'Suggested Practice Questions'}
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SAMPLE_QUESTIONS.slice(0, 6).map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => loadPractice(q)}
              className="group rounded-2xl border border-ink/10 bg-white p-5 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-primary-400"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-[11px] font-bold text-primary-700">
                  {q.topic}
                </span>
                <span className="text-[11px] font-semibold text-slate-400">{q.difficulty}</span>
              </div>
              <h3 className="mt-3 font-bold text-ink group-hover:text-primary-700">
                {isTa ? q.titleTa : q.title}
              </h3>
              <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                {isTa ? q.descriptionTa : q.description}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
