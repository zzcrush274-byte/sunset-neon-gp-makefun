// Synthesised sound only — no audio files, no network. A WebAudio engine
// hum whose pitch follows speed, a skid hiss, countdown beeps and a short
// finish jingle. Created on the first user gesture; M mutes.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      // Looping noise buffer for skids.
      const len = ctx.sampleRate * 1;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(bp).connect(skidGain).connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }
  function beep(freq, dur, when = 0, vol = 0.16) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setMuted(m) { muted = m; if (engineGain) engineGain.gain.value = 0; if (skidGain) skidGain.gain.value = 0; },
    isMuted() { return muted; },
    countdown(n) { beep(n === 0 ? 880 : 440, n === 0 ? 0.5 : 0.18); },
    finish() { [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.22, i * 0.13, 0.18)); },
    bump() { beep(140, 0.12, 0, 0.2); },
    update(speedRatio, drifting, racing) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engineGain.gain.setTargetAtTime(racing ? 0.05 + speedRatio * 0.05 : 0, t, 0.1);
      engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, t, 0.08);
      skidGain.gain.setTargetAtTime(drifting && racing ? 0.06 : 0, t, 0.08);
    },
  };
}
