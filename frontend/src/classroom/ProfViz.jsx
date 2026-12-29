import React from 'react';
import { motion } from 'framer-motion';

/**
 * Prof. Viz — CodeViz's single original 2D cartoon teacher character.
 * Note: There is deliberately NO second cartoon student — the human user is the student!
 * Supported emotions: happy, thinking, explaining, confused, surprised, celebrating, encouraging.
 */
const EMOTION_META = {
  happy: { labelEn: 'Happy', labelTa: 'மகிழ்ச்சி', badge: 'bg-emerald-100 text-emerald-800' },
  thinking: { labelEn: 'Thinking', labelTa: 'சிந்திக்கிறார்', badge: 'bg-amber-100 text-amber-800' },
  explaining: { labelEn: 'Explaining', labelTa: 'விளக்குகிறார்', badge: 'bg-indigo-100 text-indigo-800' },
  confused: { labelEn: 'Checking', labelTa: 'ஆராய்கிறார்', badge: 'bg-slate-200 text-slate-800' },
  surprised: { labelEn: 'Whoa!', labelTa: 'ஆச்சரியம்!', badge: 'bg-rose-100 text-rose-800' },
  celebrating: { labelEn: 'Awesome!', labelTa: 'அருமை!', badge: 'bg-amber-100 text-amber-900' },
  encouraging: { labelEn: 'Encouraging', labelTa: 'ஊக்கமளிக்கிறார்', badge: 'bg-teal-100 text-teal-800' },
};

export default function ProfViz({
  emotion = 'explaining',
  size = 150,
  language = 'en',
  showBadge = true,
  isSpeaking = false,
}) {
  const safeEmotion = EMOTION_META[emotion] ? emotion : 'explaining';
  const meta = EMOTION_META[safeEmotion];

  // Expressive eyebrow offsets
  const browLeftY = safeEmotion === 'surprised' ? 58 : safeEmotion === 'confused' ? 60 : safeEmotion === 'thinking' ? 62 : 63;
  const browRightY = safeEmotion === 'surprised' ? 58 : safeEmotion === 'confused' ? 65 : safeEmotion === 'thinking' ? 60 : 63;

  // Mouth shapes (animated when Prof. Viz is speaking!)
  const renderMouth = () => {
    if (isSpeaking) {
      return (
        <motion.ellipse
          cx="100"
          cy="98"
          rx="8"
          ry="6"
          fill="#BE123C"
          stroke="#1E293B"
          strokeWidth="2.5"
          animate={{ ry: [2.5, 7.5, 3, 6.5, 2.5] }}
          transition={{ repeat: Infinity, duration: 0.48 }}
        />
      );
    }
    switch (safeEmotion) {
      case 'happy':
      case 'celebrating':
        return <path d="M 85 95 Q 100 110 115 95 Z" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" strokeLinejoin="round" />;
      case 'encouraging':
        return <path d="M 88 96 Q 100 106 112 96" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />;
      case 'surprised':
        return <ellipse cx="100" cy="99" rx="7" ry="8.5" fill="#BE123C" stroke="#1E293B" strokeWidth="2.5" />;
      case 'thinking':
        return <path d="M 90 99 Q 101 97 110 99" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />;
      case 'confused':
        return <path d="M 88 100 Q 95 96 101 100 T 112 99" fill="none" stroke="#1E293B" strokeWidth="2.8" strokeLinecap="round" />;
      default: // explaining
        return <path d="M 88 96 Q 100 104 112 95" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />;
    }
  };

  // Arm / chalk piece animation based on state
  const pointerAnimate = isSpeaking
    ? { rotate: [-6, -24, -10, -26, -6], y: [0, -5, -1, -6, 0] }
    : safeEmotion === 'celebrating'
    ? { rotate: [-14, -30, -14], y: [0, -6, 0] }
    : safeEmotion === 'explaining'
    ? { rotate: [0, -10, 0] }
    : safeEmotion === 'thinking'
    ? { rotate: 18 }
    : { rotate: 0 };

  return (
    <div className="inline-flex flex-col items-center select-none">
      <motion.svg
        width={size}
        height={size * 1.08}
        viewBox="0 0 200 216"
        animate={{ y: safeEmotion === 'celebrating' ? [0, -6, 0] : [0, -2, 0] }}
        transition={{ repeat: Infinity, duration: safeEmotion === 'celebrating' ? 1.1 : 3.4, ease: 'easeInOut' }}
        aria-label={`Prof. Viz feeling ${safeEmotion}`}
      >
        {/* Warm classroom spotlight halo */}
        <circle cx="100" cy="106" r="82" fill="#E0E7FF" opacity="0.55" />
        <circle cx="100" cy="106" r="66" fill="#FEF3C7" opacity="0.45" />

        {/* Celebration sparkles */}
        {safeEmotion === 'celebrating' && (
          <g>
            <motion.text
              x="28" y="48" fontSize="22"
              animate={{ scale: [0.8, 1.2, 0.8], opacity: [0.6, 1, 0.6] }}
              transition={{ repeat: Infinity, duration: 1.2 }}
            >
              ✨
            </motion.text>
            <motion.text
              x="154" y="44" fontSize="20"
              animate={{ scale: [1.1, 0.8, 1.1], opacity: [0.7, 1, 0.7] }}
              transition={{ repeat: Infinity, duration: 1.4 }}
            >
              🎉
            </motion.text>
          </g>
        )}

        {/* Thinking bubble */}
        {safeEmotion === 'thinking' && (
          <g>
            <circle cx="148" cy="60" r="4" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
            <circle cx="158" cy="48" r="7" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
            <text x="155" y="52" fontSize="9" fontWeight="700" fill="#475569">?</text>
          </g>
        )}

        {/* Torso / teal sweater */}
        <path
          d="M 48 196 C 48 148, 66 130, 100 130 C 134 130, 152 148, 152 196 Z"
          fill="#0F766E"
          stroke="#134E4A"
          strokeWidth="3"
        />
        {/* Crisp collared shirt */}
        <path d="M 80 131 L 100 156 L 120 131 Z" fill="#FFFFFF" stroke="#134E4A" strokeWidth="2" />
        {/* Warm amber bow tie */}
        <path d="M 91 140 L 100 144 L 91 149 Z M 109 140 L 100 144 L 109 149 Z" fill="#F59E0B" stroke="#92400E" strokeWidth="1.5" />
        <circle cx="100" cy="144.5" r="3" fill="#D97706" />

        {/* Left arm holding white chalk piece + writing dust */}
        <motion.g
          style={{ transformOrigin: '140px 148px' }}
          animate={pointerAnimate}
          transition={{ repeat: Infinity, duration: isSpeaking ? 1.15 : 2.2, ease: 'easeInOut' }}
        >
          <path d="M 138 146 L 166 124" stroke="#0F766E" strokeWidth="16" strokeLinecap="round" />
          {/* Wooden chalk holder / white chalk stick */}
          <line x1="166" y1="124" x2="188" y2="92" stroke="#F8FAFC" strokeWidth="7" strokeLinecap="round" />
          <line x1="166" y1="124" x2="175" y2="111" stroke="#FBBF24" strokeWidth="7" strokeLinecap="round" />
          <circle cx="189" cy="90" r="3" fill="#FFFFFF" opacity="0.95" />
          {isSpeaking && (
            <>
              <motion.circle
                cx="194"
                cy="84"
                r="2.2"
                fill="#FFFFFF"
                animate={{ opacity: [0.9, 0], y: [0, -8], x: [0, 4] }}
                transition={{ repeat: Infinity, duration: 0.7 }}
              />
              <motion.circle
                cx="184"
                cy="82"
                r="1.8"
                fill="#FEF08A"
                animate={{ opacity: [0.9, 0], y: [0, -6], x: [0, -4] }}
                transition={{ repeat: Infinity, duration: 0.9 }}
              />
            </>
          )}
          <circle cx="166" cy="124" r="9" fill="#F6C8A4" stroke="#1E293B" strokeWidth="2" />
        </motion.g>

        {/* Neck */}
        <rect x="89" y="114" width="22" height="22" rx="6" fill="#EBB68D" />

        {/* Head */}
        <ellipse cx="100" cy="82" rx="44" ry="46" fill="#F6C8A4" stroke="#1E293B" strokeWidth="3" />

        {/* Ears */}
        <circle cx="56" cy="84" r="9" fill="#F6C8A4" stroke="#1E293B" strokeWidth="2.5" />
        <circle cx="144" cy="84" r="9" fill="#F6C8A4" stroke="#1E293B" strokeWidth="2.5" />

        {/* Friendly wavy hair */}
        <path
          d="M 55 76 C 53 38, 84 26, 112 31 C 136 36, 149 54, 145 76 C 138 56, 122 48, 100 49 C 78 50, 62 58, 55 76 Z"
          fill="#1E293B"
        />
        <path d="M 88 33 Q 99 24 114 31" stroke="#334155" strokeWidth="4" strokeLinecap="round" fill="none" />

        {/* Eyebrows */}
        <line x1="72" y1={browLeftY} x2="90" y2={browLeftY - 1} stroke="#1E293B" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="110" y1={browRightY - 1} x2="128" y2={browRightY} stroke="#1E293B" strokeWidth="3.5" strokeLinecap="round" />

        {/* Round teacher glasses */}
        <circle cx="81" cy="78" r="14" fill="#FFFFFF" fillOpacity="0.35" stroke="#4338CA" strokeWidth="3.5" />
        <circle cx="119" cy="78" r="14" fill="#FFFFFF" fillOpacity="0.35" stroke="#4338CA" strokeWidth="3.5" />
        <line x1="95" y1="78" x2="105" y2="78" stroke="#4338CA" strokeWidth="3.5" />

        {/* Expressive eyes */}
        <circle cx="81" cy="78" r={safeEmotion === 'surprised' ? 5.2 : 4.2} fill="#1E293B" />
        <circle cx="119" cy="78" r={safeEmotion === 'surprised' ? 5.2 : 4.2} fill="#1E293B" />
        <circle cx="82.5" cy="76.5" r="1.5" fill="#FFFFFF" />
        <circle cx="120.5" cy="76.5" r="1.5" fill="#FFFFFF" />

        {/* Rosy cheeks */}
        <ellipse cx="69" cy="92" rx="6" ry="3.5" fill="#FB7185" opacity="0.4" />
        <ellipse cx="131" cy="92" rx="6" ry="3.5" fill="#FB7185" opacity="0.4" />

        {/* Mouth */}
        {renderMouth()}

        {/* Small CodeViz pocket badge */}
        <rect x="64" y="162" width="24" height="16" rx="4" fill="#FFFFFF" opacity="0.92" />
        <text x="69" y="173" fontSize="8" fontWeight="800" fill="#4338CA" fontFamily="JetBrains Mono, monospace">
          {'</>'}
        </text>
      </motion.svg>

      {showBadge && (
        <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${meta.badge}`}>
          <span className="h-2 w-2 rounded-full bg-current opacity-80" />
          Prof. Viz · {language === 'ta' ? meta.labelTa : meta.labelEn}
        </span>
      )}
    </div>
  );
}
