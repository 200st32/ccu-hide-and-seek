// All ghost-mode sounds are made here with Web Audio (no files). start() must run in a click / key / touch handler.
let ac = null, out = null, noiseBuf = null, muted = false;
const VOLUME = 0.8;
export function start(){
  if (!ac){
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : VOLUME;
    const limit = ac.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 12; out.connect(limit).connect(ac.destination);   // loud moments never clip
    noiseBuf = ac.createBuffer(1, ac.sampleRate*2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random()*2 - 1;
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}
export const ready = () => !!ac && ac.state === 'running';
export function toggleMute(){ muted = !muted; if (out) out.gain.setTargetAtTime(muted ? 0 : VOLUME, ac.currentTime, 0.03); return muted; }

// ---------- building blocks ----------
// volume envelope: 0 → v in `a` seconds, → 0 at `d` seconds; `place` = {pan −1..1, gain, cut (low-pass Hz)} from where the sound is
function env(t, v, a, d, place){
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v*(place?.gain ?? 1)), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  let n = g; if (place?.cut){ const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = place.cut; n = n.connect(f); }
  if (place?.pan && ac.createStereoPanner){ const p = ac.createStereoPanner(); p.pan.value = place.pan; n = n.connect(p); }
  n.connect(out); return g;
}
function tone(type, f0, f1, t, d, to){ const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(to); o.start(t); o.stop(t + d + 0.05); return o; }
function hiss(t, d, type, f, q, to){ const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(to); s.start(t, Math.random()*1.5); s.stop(t + d + 0.05); return b; }

// ---------- one-shot sounds ----------
export const play = {
  // second ghost: rising two-tone siren, twice, over a low boom
  alarm(){ const t = ac.currentTime; tone('sine', 90, 32, t, 1.6, env(t, 0.9, 0.01, 1.6));
    for (let k = 0; k < 4; k++){ const s = t + 0.1 + k*0.62; tone('sawtooth', 330, 780, s, 0.55, env(s, 0.35, 0.04, 0.6)); tone('square', 333, 787, s, 0.55, env(s, 0.16, 0.04, 0.6)); } },
};
export function sound(name, ...a){ if (ready() && play[name]) play[name](...a); }
