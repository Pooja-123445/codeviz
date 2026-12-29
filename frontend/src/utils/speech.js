/**
 * Browser Web Speech API helper for Prof. Viz (best Tamil & simple English voices)
 * plus a gentle synthesized chalk-write tap sound using Web Audio API.
 * Zero external audio files or API keys required.
 */

let cachedVoices = [];
let audioCtx = null;

export function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function loadVoices() {
  if (!isSpeechSupported()) return [];
  try {
    const v = window.speechSynthesis.getVoices() || [];
    if (v.length > 0) cachedVoices = v;
    return cachedVoices;
  } catch {
    return [];
  }
}

if (typeof window !== 'undefined' && isSpeechSupported()) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    loadVoices();
  };
}

function pickBestVoice(language) {
  const voices = loadVoices();
  if (language === 'ta') {
    return (
      voices.find((v) => v.lang?.toLowerCase() === 'ta-in' && /google|valluvar|pallavi|natural/i.test(v.name)) ||
      voices.find((v) => v.lang?.toLowerCase() === 'ta-in') ||
      voices.find((v) => v.lang?.toLowerCase().startsWith('ta')) ||
      null
    );
  }
  return (
    voices.find((v) => v.lang?.toLowerCase() === 'en-in' && /google|neerja|heera|ravi|natural/i.test(v.name)) ||
    voices.find((v) => v.lang?.toLowerCase() === 'en-in') ||
    voices.find((v) => v.lang?.toLowerCase() === 'en-us' && /google|aria|samantha|natural/i.test(v.name)) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith('en')) ||
    null
  );
}

export function stopSpeaking() {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function getVoiceAvailability(language = 'en') {
  return Boolean(pickBestVoice(language));
}

export function speakText(text, language = 'en', { onStart, onEnd, rate = 0.96 } = {}) {
  if (!isSpeechSupported() || !text) {
    onEnd?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const clean = String(text)
      .replace(/`/g, '')
      .replace(/\*\*/g, '')
      .replace(/→/g, language === 'ta' ? ' ஆகிறது ' : ' becomes ')
      .replace(/==/g, language === 'ta' ? ' சமமா ' : ' equals ')
      .replace(/!=/g, language === 'ta' ? ' சமமில்லை ' : ' is not equal to ');

    const utter = new SpeechSynthesisUtterance(clean);
    const chosen = pickBestVoice(language);
    utter.lang = language === 'ta' ? 'ta-IN' : chosen?.lang || 'en-IN';
    if (chosen) utter.voice = chosen;

    // Slightly slower rate for Tamil so beginners hear every word clearly
    utter.rate = Math.min(1.25, Math.max(0.78, language === 'ta' ? rate * 0.92 : rate));
    utter.pitch = 1.03;
    utter.onstart = () => onStart?.();
    utter.onend = () => onEnd?.();
    utter.onerror = () => onEnd?.();

    window.speechSynthesis.speak(utter);
  } catch {
    onEnd?.();
  }
}

/**
 * Subtle chalk-on-blackboard tap sound using Web Audio API.
 */
export function playChalkSound() {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const bufferSize = Math.floor(audioCtx.sampleRate * 0.045);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600;
    filter.Q.value = 2.0;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    noise.start(now);
  } catch {
    // gracefully ignore autoplay restrictions
  }
}
