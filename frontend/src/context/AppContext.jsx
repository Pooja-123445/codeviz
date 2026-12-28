import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { SAMPLE_QUESTIONS } from '../data/sampleQuestions';
import { checkServiceHealth } from '../services/api';

const AppContext = createContext(null);

const STORAGE_KEYS = {
  USER: 'codeviz_user',
  LANG: 'codeviz_lang',
  HISTORY: 'codeviz_history',
  SAVED: 'codeviz_saved',
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function AppProvider({ children }) {
  const [user, setUser] = useState(() => readJson(STORAGE_KEYS.USER, null));
  const [language, setLanguage] = useState(() => localStorage.getItem(STORAGE_KEYS.LANG) || 'en');
  const [health, setHealth] = useState({ backend: null, execution: null, ai: null, checked: false });

  // Active submission & analysis session
  const [draftQuestion, setDraftQuestion] = useState(SAMPLE_QUESTIONS[0].title);
  const [draftCode, setDraftCode] = useState(SAMPLE_QUESTIONS[0].code);
  const [selectedSampleId, setSelectedSampleId] = useState(SAMPLE_QUESTIONS[0].id);

  const [analysisResult, setAnalysisResult] = useState(null);
  const [explanations, setExplanations] = useState([]);
  const [activeLineFocus, setActiveLineFocus] = useState(null);

  const [history, setHistory] = useState(() => readJson(STORAGE_KEYS.HISTORY, []));
  const [savedLessons, setSavedLessons] = useState(() => readJson(STORAGE_KEYS.SAVED, []));

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.LANG, language);
  }, [language]);

  useEffect(() => {
    if (user) localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    else localStorage.removeItem(STORAGE_KEYS.USER);
  }, [user]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify(savedLessons));
  }, [savedLessons]);

  const refreshHealth = useCallback(async () => {
    const status = await checkServiceHealth();
    setHealth({ ...status, checked: true });
  }, []);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  const addHistoryEntry = useCallback((entry) => {
    setHistory((prev) => [entry, ...prev].slice(0, 30));
  }, []);

  const toggleSaveLesson = useCallback((lesson) => {
    setSavedLessons((prev) => {
      const exists = prev.some((item) => item.id === lesson.id);
      if (exists) return prev.filter((item) => item.id !== lesson.id);
      return [lesson, ...prev];
    });
  }, []);

  const markLessonCompleted = useCallback((id) => {
    setHistory((prev) => prev.map((item) => (item.id === id ? { ...item, completed: true } : item)));
  }, []);

  const value = {
    user,
    setUser,
    language,
    setLanguage,
    toggleLanguage: () => setLanguage((l) => (l === 'en' ? 'ta' : 'en')),
    health,
    refreshHealth,
    draftQuestion,
    setDraftQuestion,
    draftCode,
    setDraftCode,
    selectedSampleId,
    setSelectedSampleId,
    analysisResult,
    setAnalysisResult,
    explanations,
    setExplanations,
    activeLineFocus,
    setActiveLineFocus,
    history,
    addHistoryEntry,
    savedLessons,
    toggleSaveLesson,
    markLessonCompleted,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
