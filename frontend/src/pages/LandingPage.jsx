import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Play,
  Sparkles,
  Code2,
  Cpu,
  MessageCircleQuestion,
  Globe,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import ProfViz from '../classroom/ProfViz';
import { useApp } from '../context/AppContext';

const PREVIEW_STEPS = [
  { line: 1, arr: [3, 8, 2, 5], i: 0, max: 0, note: 'Create numbered array boxes' },
  { line: 4, arr: [3, 8, 2, 5], i: 0, max: 3, note: '3 > 0 → update max to 3!' },
  { line: 4, arr: [3, 8, 2, 5], i: 1, max: 8, note: '8 > 3 → update max to 8!' },
  { line: 3, arr: [3, 8, 2, 5], i: 2, max: 8, note: '2 > 8 is FALSE → keep 8' },
  { line: 3, arr: [3, 8, 2, 5], i: 3, max: 8, note: '5 > 8 is FALSE → keep 8' },
];

export default function LandingPage() {
  const { language } = useApp();
  const navigate = useNavigate();
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setStepIdx((s) => (s + 1) % PREVIEW_STEPS.length);
    }, 1800);
    return () => clearInterval(id);
  }, []);

  const cur = PREVIEW_STEPS[stepIdx];
  const isTa = language === 'ta';

  return (
    <div className="paper-grid min-h-screen">
      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary-200 bg-primary-50 px-3.5 py-1.5 text-xs font-bold text-primary-700">
              <Sparkles className="h-3.5 w-3.5" />
              {isTa
                ? 'AI இயக்கப்படும் அனிமேட்டட் நிரலாக்க வகுப்பறை'
                : 'AI-Powered Animated Programming Classroom'}
            </div>

            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-ink sm:text-5xl lg:text-6xl">
              {isTa ? (
                <>
                  கோடை வெறுமனே படிக்காதீர்கள்.{' '}
                  <span className="text-primary-600">அது உயிர் பெறுவதைப் பாருங்கள்.</span>
                </>
              ) : (
                <>
                  Don&apos;t Just Read Code.{' '}
                  <span className="text-primary-600">Watch It Come Alive.</span>
                </>
              )}
            </h1>

            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
              {isTa
                ? 'உண்மையான கோட் execution, அனிமேட்டட் காட்சிகள், ஆங்கிலம் மற்றும் தமிழ் விளக்கங்கள் மற்றும் உங்கள் சந்தேகங்களுக்கு உடனடி பதில்களுடன் Java கற்றுக்கொள்ளுங்கள்.'
                : 'Learn programming through animated execution, personalized AI teaching and interactive visual explanations — line by line, in English and Tamil.'}
            </p>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <button
                type="button"
                onClick={() => navigate('/studio')}
                className="inline-flex items-center gap-2 rounded-2xl bg-primary-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary-600/25 transition hover:bg-primary-700"
              >
                <Play className="h-4 w-4 fill-current" />
                {isTa ? 'கற்கத் தொடங்கு' : 'Start Learning'}
              </button>
              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-2xl border border-ink/15 bg-white px-6 py-3.5 text-sm font-bold text-ink shadow-sm transition hover:border-primary-400"
              >
                {isTa ? 'அம்சங்களைப் பார்க்க' : 'Explore Features'}
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-5 text-xs font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {isTa ? 'உண்மையான Execution Traces' : 'Verified Execution Traces'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {isTa ? 'ஆங்கிலம் + தமிழ்' : 'English & Tamil'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {isTa ? 'வரி வாரியான சந்தேகங்கள்' : 'Line-level Doubt Solving'}
              </span>
            </div>
          </div>

          {/* Live Animated Preview Classroom Card */}
          <div className="lg:col-span-5">
            <div className="chalkboard-grid relative rounded-3xl border-[6px] border-amber-900/60 p-6 text-white shadow-board">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                <span className="font-mono text-xs font-bold text-amber-300">
                  Live Classroom Preview
                </span>
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  Step {stepIdx + 1}/{PREVIEW_STEPS.length}
                </span>
              </div>

              {/* Array Boxes Preview */}
              <div className="mt-5 flex items-end justify-center gap-2.5">
                {cur.arr.map((val, idx) => (
                  <div key={idx} className="flex flex-col items-center">
                    <span
                      className={`mb-1 h-5 rounded px-1.5 font-mono text-[11px] font-bold ${
                        idx === cur.i ? 'bg-amber-400 text-slate-900' : 'opacity-0'
                      }`}
                    >
                      i={idx}
                    </span>
                    <motion.div
                      animate={{
                        scale: idx === cur.i ? 1.12 : 1,
                        borderColor: idx === cur.i ? '#FBBF24' : 'rgba(255,255,255,0.2)',
                      }}
                      className={`flex h-12 w-12 items-center justify-center rounded-xl border-2 font-mono text-lg font-extrabold ${
                        idx === cur.i ? 'bg-amber-400/20 text-amber-100' : 'bg-white/5 text-white'
                      }`}
                    >
                      {val}
                    </motion.div>
                    <span className="mt-1 font-mono text-[10px] text-slate-400">[{idx}]</span>
                  </div>
                ))}
              </div>

              {/* Variable Box Preview */}
              <div className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-white/10 px-4 py-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-200">
                    Memory Box
                  </span>
                  <p className="font-mono text-lg font-extrabold text-emerald-300">
                    max = {cur.max}
                  </p>
                </div>
                <p className="max-w-[180px] text-right text-xs font-medium text-slate-200">
                  {cur.note}
                </p>
              </div>

              {/* Single Cartoon Teacher beside the board */}
              <div className="mt-4 flex items-center justify-center">
                <ProfViz
                  emotion={cur.max === 8 && cur.i === 1 ? 'celebrating' : cur.i >= 2 ? 'thinking' : 'explaining'}
                  size={122}
                  language={language}
                  showBadge={true}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {isTa ? 'CodeViz ஏன் வேறுபடுகிறது?' : 'Why Students Love CodeViz'}
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600">
            {isTa
              ? 'வெறும் compiler error அல்ல — ஒவ்வொரு வரியும் ஏன், எப்படி இயங்குகிறது என்பதை நேரில் பாருங்கள்.'
              : 'Not just outputs and error codes. See what every single operation is doing and why it matters.'}
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Code2,
              title: isTa ? 'உண்மையான Java பகுப்பாய்வு' : 'Real Java Code Analysis',
              desc: 'Syntax errors, runtime exceptions, test cases, edge cases, and complexity estimates with clickable line numbers.',
            },
            {
              icon: Cpu,
              title: isTa ? 'Execution Trace Engine' : 'Deterministic Trace Engine',
              desc: 'Every variable update, array pointer jump, condition result, stack push, and queue operation comes from actual execution.',
            },
            {
              icon: MessageCircleQuestion,
              title: isTa ? 'வரி வாரியான சந்தேகங்கள்' : 'Contextual Doubt Assistant',
              desc: 'Click Ask Teacher on any line. Prof. Viz sees your exact variable values, array state, and execution step.',
            },
            {
              icon: Globe,
              title: isTa ? 'ஆங்கிலம் & தமிழ்' : 'English & Tamil Support',
              desc: 'Switch languages mid-lesson without resubmitting code. Java keywords stay intact while explanations sound natural.',
            },
            {
              icon: Play,
              title: isTa ? 'Step-by-Step கட்டுப்பாடுகள்' : 'Full Playback Controls',
              desc: 'Previous, Next, Play, Pause, Replay, Restart, and Animation Speed — learn at your own comfortable pace.',
            },
            {
              icon: ShieldCheck,
              title: isTa ? 'பாதுகாப்பான Sandbox' : 'Isolated Execution Design',
              desc: 'Docker worker configuration with non-root execution, CPU/memory limits, timeouts, and read-only filesystem.',
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-ink/10 bg-white p-6 shadow-soft transition hover:-translate-y-0.5 hover:border-primary-300"
            >
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-ink">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-ink/10 bg-white/70 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-extrabold tracking-tight text-ink">
            {isTa ? 'இது எப்படி செயல்படுகிறது' : 'How CodeViz Works'}
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {[
              { step: '01', title: 'Submit Question & Java Code', desc: 'Paste your program or pick a starter example from Arrays to Stacks.' },
              { step: '02', title: 'Analyze & Execute Safely', desc: 'Compiler checks, test cases, edge cases, and step-by-step tracing run.' },
              { step: '03', title: 'Watch It Animate', desc: 'Enter the classroom and watch boxes, pointers, and conditions come alive.' },
              { step: '04', title: 'Ask Prof. Viz Anything', desc: 'Pause on any line, ask a doubt in English or Tamil, and replay.' },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl border border-ink/10 bg-canvas p-5">
                <span className="font-mono text-2xl font-extrabold text-primary-600">{item.step}</span>
                <h3 className="mt-2 font-bold text-ink">{item.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link
              to="/studio"
              className="inline-flex items-center gap-2 rounded-2xl bg-ink px-7 py-3.5 text-sm font-bold text-white transition hover:bg-primary-700"
            >
              {isTa ? 'இப்போது Studio திறக்கவும்' : 'Open Code Submission Studio'}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-7xl px-4 py-10 text-center text-xs text-slate-500 sm:px-6">
        <p className="font-semibold text-slate-700">CodeViz — Every Line. A Living Story.</p>
        <p className="mt-1">
          Full-stack architecture: React + Vite + Spring Boot + MySQL + Isolated Java Runner + FastAPI AI Teacher.
        </p>
      </footer>
    </div>
  );
}
