// Lightweight sound effects (Web Audio API) & multi-tier Text-to-Speech helper
// Tier 1: Desktop local /api/tts MP3 proxy (zero CORS issues, cached, EN + VI)
// Tier 2: Direct Google Translate TTS MP3 via HTML5 Audio (web browsers, EN + VI)
// Tier 3: Windows native SAPI via pywebview bridge (offline EN) / browser speechSynthesis
const SoundFX = (() => {
  let ctx = null;
  let enabled = true;
  let currentAudio = null;
  let speakSeq = 0;

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type = "sine", startOffset = 0, gainVal = 0.14) {
    const audio = ensureCtx();
    if (!audio) return;
    const now = audio.currentTime + startOffset;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function stopCurrentSpeech() {
    if (currentAudio) {
      try {
        currentAudio.pause();
        currentAudio.src = "";
      } catch {
        // ignore
      }
      currentAudio = null;
    }
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  function tryPlayMp3Url(url, rate, mySeq) {
    return new Promise((resolve) => {
      if (mySeq !== speakSeq) return resolve(false);
      const audio = new Audio();
      audio.preload = "auto";
      audio.src = url;
      audio.playbackRate = Math.min(1.15, Math.max(0.75, rate || 0.92));
      currentAudio = audio;

      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        audio.onended = null;
        audio.onerror = null;
        resolve(ok);
      };

      audio.onerror = () => done(false);
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            // Audio started playing successfully
            done(true);
          })
          .catch(() => done(false));
      } else {
        done(true);
      }
    });
  }

  function tryBrowserSpeech(text, lang, rate, mySeq) {
    if (mySeq !== speakSeq || !("speechSynthesis" in window)) return false;
    try {
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      setTimeout(() => {
        if (mySeq !== speakSeq) return;
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = lang;
        utter.rate = rate;
        utter.pitch = 1.05;
        const voices = window.speechSynthesis.getVoices() || [];
        const match = voices.find((v) =>
          v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase())
        );
        if (match) utter.voice = match;
        window.speechSynthesis.speak(utter);
      }, 60);
      return true;
    } catch {
      return false;
    }
  }

  function isDesktopApp() {
    return Boolean(window.pywebview && window.pywebview.api);
  }

  return {
    setEnabled(val) {
      enabled = Boolean(val);
      if (!enabled) stopCurrentSpeech();
    },
    isEnabled() {
      return enabled;
    },
    click() {
      playTone(540, 0.06, "triangle", 0, 0.06);
    },
    correct() {
      playTone(523.25, 0.12, "triangle", 0, 0.13);
      playTone(659.25, 0.12, "triangle", 0.09, 0.13);
      playTone(783.99, 0.22, "sine", 0.18, 0.14);
    },
    wrong() {
      playTone(280, 0.15, "sine", 0, 0.11);
      playTone(220, 0.22, "sine", 0.12, 0.1);
    },
    fanfare() {
      playTone(523.25, 0.14, "triangle", 0, 0.14);
      playTone(659.25, 0.14, "triangle", 0.11, 0.14);
      playTone(783.99, 0.16, "triangle", 0.22, 0.14);
      playTone(1046.5, 0.38, "sine", 0.34, 0.16);
    },
    stopSpeech: stopCurrentSpeech,
    speak(text, lang = "en-US", rate = 0.9) {
      const clean = String(text || "").trim();
      if (!clean) return false;
      stopCurrentSpeech();
      const mySeq = ++speakSeq;
      const shortLang = lang.toLowerCase().startsWith("vi") ? "vi" : "en";
      const encQ = encodeURIComponent(clean.slice(0, 180));

      (async () => {
        // 1. Desktop local /api/tts MP3 proxy (zero CORS/ORB issues, cached, EN + VI)
        if (isDesktopApp()) {
          const okLocal = await tryPlayMp3Url(`/api/tts?lang=${shortLang}&q=${encQ}`, rate, mySeq);
          if (okLocal || mySeq !== speakSeq) return;
        }

        // 2. Offline Windows native SAPI fallback (Desktop .exe)
        if (isDesktopApp() && typeof window.pywebview.api.speak_text === "function") {
          try {
            window.pywebview.api.speak_text(clean, lang);
            return;
          } catch {
            // fall through to browser speechSynthesis
          }
        }

        // 3. Browser Web Speech API fallback (no blocked direct Google TTS hotlink)
        tryBrowserSpeech(clean, lang, rate, mySeq);
      })();

      return true;
    },
  };
})();
