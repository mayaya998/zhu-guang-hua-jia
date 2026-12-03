(() => {
  'use strict';

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const STORAGE_KEY = 'zhu-guang-hua-jia:sfx';
  const toggle = document.getElementById('sfx-toggle');
  const video = document.getElementById('picture');
  let ctx = null;
  let noiseBuffer = null;
  let lastHover = 0;

  let enabled = true;
  try { enabled = localStorage.getItem(STORAGE_KEY) !== '0'; } catch {}

  function syncToggle() {
    if (!toggle) return;
    toggle.setAttribute('aria-pressed', String(!enabled));
    toggle.setAttribute('aria-label', enabled ? '关闭互动音效' : '开启互动音效');
    toggle.textContent = enabled ? '音效 开' : '音效 关';
  }

  function ensureContext(fromGesture) {
    if (!AudioCtx || !enabled || video?.muted) return null;
    if (!ctx && fromGesture) {
      try { ctx = new AudioCtx(); } catch { return null; }
    }
    if (!ctx) return null;
    if (ctx.state === 'suspended' && fromGesture) {
      ctx.resume().catch(() => {});
    }
    return ctx.state === 'running' || fromGesture ? ctx : null;
  }

  function getNoise(audio) {
    if (noiseBuffer) return noiseBuffer;
    const length = Math.floor(audio.sampleRate * 0.7);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      // Gentle pink-tinted noise avoids harsh digital hiss.
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 2.6;
    }
    noiseBuffer = buffer;
    return buffer;
  }

  function tone(audio, { freq, endFreq, type = 'sine', delay = 0, attack = 0.008, decay = 0.16, peak = 0.05 }) {
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + decay);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + attack + decay + 0.02);
  }

  function filteredNoise(audio, { freq, endFreq, q = 1.2, delay = 0, attack = 0.015, decay = 0.14, peak = 0.04 }) {
    const start = audio.currentTime + delay;
    const src = audio.createBufferSource();
    src.buffer = getNoise(audio);
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, start);
    if (endFreq) filter.frequency.exponentialRampToValueAtTime(endFreq, start + decay);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    src.start(start);
    src.stop(start + attack + decay + 0.02);
  }

  const sfx = {
    enter() {
      const audio = ensureContext(true);
      if (!audio) return;
      filteredNoise(audio, { freq: 420, endFreq: 1250, q: 1.1, attack: 0.06, decay: 0.46, peak: 0.055 });
      tone(audio, { freq: 293.66, type: 'sine', delay: 0.02, attack: 0.04, decay: 0.72, peak: 0.042 });
      tone(audio, { freq: 440, type: 'sine', delay: 0.11, attack: 0.05, decay: 0.78, peak: 0.032 });
    },
    hover(slot = 1) {
      const now = performance.now();
      if (now - lastHover < 80) return;
      const audio = ensureContext(false);
      if (!audio || audio.state !== 'running') return;
      lastHover = now;
      const base = [523.25, 622.25, 739.99][Math.max(0, Math.min(2, slot - 1))];
      tone(audio, { freq: base, endFreq: base * 1.16, type: 'sine', attack: 0.004, decay: 0.065, peak: 0.024 });
    },
    select(isSecret = false) {
      const audio = ensureContext(true);
      if (!audio) return;
      filteredNoise(audio, { freq: 320, endFreq: 160, q: 1.4, attack: 0.004, decay: 0.045, peak: 0.04 });
      if (isSecret) {
        tone(audio, { freq: 329.63, type: 'triangle', attack: 0.01, decay: 0.48, peak: 0.05 });
        tone(audio, { freq: 493.88, type: 'sine', delay: 0.06, attack: 0.015, decay: 0.56, peak: 0.04 });
      } else {
        tone(audio, { freq: 261.63, endFreq: 220, type: 'triangle', attack: 0.006, decay: 0.24, peak: 0.055 });
      }
    },
    paper() {
      const audio = ensureContext(true);
      if (!audio) return;
      filteredNoise(audio, { freq: 1650, endFreq: 860, q: 0.9, attack: 0.01, decay: 0.12, peak: 0.036 });
    },
    click() {
      const audio = ensureContext(true);
      if (!audio) return;
      tone(audio, { freq: 340, endFreq: 145, type: 'sine', attack: 0.003, decay: 0.045, peak: 0.032 });
    },
  };

  window.FILM_SFX = sfx;

  toggle?.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0'); } catch {}
    syncToggle();
    if (enabled) sfx.click();
  });
  document.addEventListener('pointerdown', () => ensureContext(true), { passive: true });
  syncToggle();
})();
