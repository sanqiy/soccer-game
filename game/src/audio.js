// Pier Pressure — Seaside Derby: synthesised sounds, no audio files.
// Whistle, boot-on-ball thump, goal cheer and UI clicks, all WebAudio.
export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    ensure() {
      if (!audio.ctx) {
        try {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          audio.ctx = new Ctx();
        } catch {
          audio.ctx = null;
        }
      }
      if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
      return audio.ctx;
    },
    tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
      const ctx = audio.ensure();
      if (!ctx || audio.muted) return;
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    },
    noise(dur, gain = 0.15, filterFreq = 1200, when = 0) {
      const ctx = audio.ensure();
      if (!ctx || audio.muted) return;
      const t = ctx.currentTime + when;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter).connect(g).connect(ctx.destination);
      src.start(t);
    },
    kick() {
      audio.noise(0.09, 0.22, 300);
      audio.tone(90, 0.1, 'sine', 0.2);
    },
    pass() {
      audio.noise(0.06, 0.12, 600);
    },
    whistle(long = false) {
      // A pea whistle: two quick blasts, or one long blast.
      audio.tone(2350, long ? 0.9 : 0.22, 'square', 0.05);
      audio.tone(2450, long ? 0.9 : 0.22, 'square', 0.04, 0.02);
      if (!long) audio.tone(2350, 0.22, 'square', 0.05, 0.3);
    },
    goal() {
      // Crowd swell + whistle.
      audio.noise(1.4, 0.16, 900);
      audio.noise(1.1, 0.1, 2200, 0.15);
      audio.tone(523, 0.25, 'triangle', 0.08, 0.05);
      audio.tone(659, 0.3, 'triangle', 0.08, 0.2);
      audio.tone(784, 0.5, 'triangle', 0.1, 0.35);
      audio.whistle(false);
    },
    click() {
      audio.tone(660, 0.06, 'triangle', 0.08);
    },
    bounce() {
      audio.noise(0.05, 0.08, 500);
    },
  };
  return audio;
}
