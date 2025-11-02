// audio concurrency limiter
const MAX_CONCURRENT_SOUNDS = 30;
let _activeSounds = 0;

export function playClick(volume = 0.7) {
  try {
    if (_activeSounds >= MAX_CONCURRENT_SOUNDS) return; // limit concurrency
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!playClick.ctx) playClick.ctx = new AC();
    const ctx = playClick.ctx;
    if (ctx.state === "suspended") ctx.resume();

    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(900, t0);
    osc.frequency.exponentialRampToValueAtTime(1800, t0 + 0.02);

    const v = Math.max(0, Math.min(1, volume));
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.3 * v, t0 + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08);

    osc.connect(gain).connect(ctx.destination);
    _activeSounds++;
    const onEnd = () => { _activeSounds = Math.max(0, _activeSounds - 1); osc.removeEventListener("ended", onEnd); };
    osc.addEventListener("ended", onEnd);
    osc.start(t0);
    osc.stop(t0 + 0.09);
  } catch {}
}

export function playExplosion(volume = 0.8, tone = 0.6) {
  try {
    if (_activeSounds >= MAX_CONCURRENT_SOUNDS) return; // limit concurrency
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!playClick.ctx) playClick.ctx = new AC();
    const ctx = playClick.ctx;
    if (ctx.state === "suspended") ctx.resume();

    const t0 = ctx.currentTime;
    const bass = ctx.createOscillator();
    const noise = ctx.createBufferSource();
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    noise.buffer = noiseBuf;

    const gain = ctx.createGain();
    const filt = ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(1200 * Math.max(0.5, tone), t0);

    bass.type = "sawtooth";
    bass.frequency.setValueAtTime(120 * Math.max(0.5, tone), t0);
    bass.frequency.exponentialRampToValueAtTime(60 * Math.max(0.5, tone), t0 + 0.25);

    gain.gain.setValueAtTime(0.0001, t0);
    const v = Math.max(0, Math.min(1, volume));
    gain.gain.exponentialRampToValueAtTime(0.7 * v, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);

    bass.connect(filt);
    noise.connect(filt);
    filt.connect(gain).connect(ctx.destination);

    _activeSounds++;
    let endedCounted = false;
    const finishHandler = () => { if (!endedCounted) { endedCounted = true; _activeSounds = Math.max(0, _activeSounds - 1); } };

    bass.addEventListener("ended", finishHandler);
    noise.addEventListener("ended", finishHandler);

    bass.start(t0);
    noise.start(t0);
    bass.stop(t0 + 0.5);
    noise.stop(t0 + 0.5);
  } catch {}
}