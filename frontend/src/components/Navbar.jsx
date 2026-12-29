import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Globe, LogOut, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function Navbar() {
  const { user, setUser, language, toggleLanguage, health } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path) => location.pathname === path;

  const execUp = Boolean(health.execution);
  const aiUp = Boolean(health.ai);

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-600 font-mono text-sm font-extrabold text-white shadow-sm">
            {'</>'}
          </div>
          <div className="leading-tight">
            <span className="text-lg font-extrabold tracking-tight text-ink">CodeViz</span>
            <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
              Every Line. A Living Story.
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {[
            { to: '/dashboard', label: language === 'ta' ? 'டாஷ்போர்ட்' : 'Dashboard' },
            { to: '/studio', label: language === 'ta' ? 'ஸ்டுடியோ' : 'Studio' },
            { to: '/practice', label: language === 'ta' ? 'DSA பயிற்சி' : 'Practice' },
            { to: '/dictionary', label: language === 'ta' ? 'அகராதி' : 'Syntax' },
            { to: '/classroom', label: language === 'ta' ? 'வகுப்பறை' : 'Classroom' },
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                isActive(item.to)
                  ? 'bg-primary-100 text-primary-700'
                  : 'text-slate-600 hover:bg-ink/5 hover:text-ink'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          {/* Honest live engine indicator */}
          <div
            title={`Execution: ${execUp ? 'Online' : 'Offline'} | AI: ${aiUp ? 'Online' : 'Offline'} | Spring Boot: ${health.backend ? 'Online' : 'Offline'}`}
            className="hidden items-center gap-1.5 rounded-full border border-ink/10 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 lg:flex"
          >
            <span className={`h-2 w-2 rounded-full ${execUp && aiUp ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {execUp && aiUp ? 'Engines Live' : 'Checking Services'}
          </div>

          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-white px-3 py-1.5 text-xs font-bold text-ink shadow-sm transition hover:border-primary-500 hover:text-primary-700"
            aria-label="Switch language between English and Tamil"
          >
            <Globe className="h-3.5 w-3.5 text-primary-600" />
            {language === 'en' ? 'தமிழ்' : 'English'}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-700 sm:inline">
                {user.fullName}
              </span>
              <button
                type="button"
                onClick={() => {
                  setUser(null);
                  navigate('/');
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-ink/10 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-rose-600"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-primary-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {language === 'ta' ? 'தொடங்கு' : 'Get Started'}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
