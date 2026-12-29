/**
 * Browser Web Speech API helper for Prof. Viz (English & Tamil).
 * Zero external API keys required; gracefully no-ops if unsupported.
 */

export function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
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

export function speakText(text, language = 'en', { onStart, onEnd, rate = 1.0 } = {}) {
  if (!isSpeechSupported() || !text) {
    onEnd?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const clean = String(text).replace(/`/g, '').replace(/\*\*/g, '');
    const utter = new SpeechSynthesisUtterance(clean);
    const voices = window.speechSynthesis.getVoices() || [];

    if (language === 'ta') {
      utter.lang = 'ta-IN';
      const taVoice = voices.find((v) => v.lang?.toLowerCase().startsWith('ta'));
      if (taVoice) utter.voice = taVoice;
    } else {
      utter.lang = 'en-IN';
      const enVoice =
        voices.find((v) => v.lang?.toLowerCase() === 'en-in') ||
        voices.find((v) => v.lang?.toLowerCase().startsWith('en'));
      if (enVoice) utter.voice = enVoice;
    }

    utter.rate = Math.min(1.4, Math.max(0.75, rate));
    utter.pitch = 1.05;
    utter.onstart = () => onStart?.();
    utter.onend = () => onEnd?.();
    utter.onerror = () => onEnd?.();

    window.speechSynthesis.speak(utter);
  } catch {
    onEnd?.();
  }
}
