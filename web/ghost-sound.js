// All ghost-mode sounds are made here with Web Audio (no files). start() must run in a click / key / touch handler.
let ac = null, out = null, noiseBuf = null, muted = false;
const VOLUME = 0.8;
export function start(){
  if (globalThis.navigator?.userActivation && !navigator.userActivation.hasBeenActive) return;   // the browser would refuse; try again on the first click or key
  if (!ac){
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : VOLUME;
    const limit = ac.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 12; out.connect(limit).connect(ac.destination);   // loud moments never clip
    noiseBuf = ac.createBuffer(1, ac.sampleRate*2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random()*2 - 1;
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}
export const isMuted = () => muted;
export const decode = b => new (globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext)(1, 1, 44100).decodeAudioData(b);   // works before the first click
let playing = null;
export function clip(buffer){ if (!ready()) return; stopClip(); playing = ac.createBufferSource(); playing.buffer = buffer; playing.connect(out); playing.start(); }
export function stopClip(){ try { playing?.stop(); } catch {} playing = null; }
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

// ---------- step 5: the ghost, the player, the building ----------
Object.assign(play, {
  // a hoarse shriek: detuned saws through moving vowel-like filters plus breath noise, falling at the end
  scream(place){ const t = ac.currentTime, d = 1.25, g = env(t, 0.75, 0.05, d, place);
    for (const [f, q, v] of [[950, 6, 1], [1750, 8, .7], [3100, 9, .45]]){ const b = ac.createBiquadFilter(), k = ac.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f*0.7, t); b.frequency.linearRampToValueAtTime(f*1.25, t + 0.25); b.frequency.linearRampToValueAtTime(f*0.6, t + d); k.gain.value = v*2.4; b.connect(k).connect(g);
      for (const m of [1, 1.017, 1.52]){ const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(380*m, t); o.frequency.exponentialRampToValueAtTime(860*m, t + 0.22); o.frequency.exponentialRampToValueAtTime(300*m, t + d);
        const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 27 + m*9; lg.gain.value = 70; l.connect(lg).connect(o.frequency); for (const x of [o, l]){ x.start(t); x.stop(t + d + 0.05); } o.connect(b); } }
    hiss(t, d, 'bandpass', 2600, 1.2, env(t, 0.5, 0.04, d*0.9, place)); },
  // a startled person: one vowel ("ah") sliding up and breaking, high for a woman, lower for a man
  shriek(sex){ const t = ac.currentTime, d = 0.75, f = sex === 'f', g = env(t, 0.95, 0.03, d), base = f ? 620 : 290;
    for (const [q0, q, v] of f ? [[1050, 5, 1], [1700, 7, .7], [3300, 8, .5]] : [[760, 5, 1], [1250, 7, .7], [2650, 8, .45]]){ const b = ac.createBiquadFilter(), k = ac.createGain(); b.type = 'bandpass'; b.frequency.value = q0; b.Q.value = q; k.gain.value = v*3; b.connect(k).connect(g);
      for (const m of [1, 1.008]){ const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base*m, t); o.frequency.exponentialRampToValueAtTime(base*1.75*m, t + 0.14); o.frequency.setValueAtTime(base*1.75*m, t + 0.4); o.frequency.exponentialRampToValueAtTime(base*1.1*m, t + d);
        l.frequency.value = 9; lg.gain.value = base*0.05; l.connect(lg).connect(o.frequency); for (const x of [o, l]){ x.start(t); x.stop(t + d + 0.05); } o.connect(b); } }
    hiss(t, d, 'bandpass', f ? 3200 : 2100, 1, env(t, 0.2, 0.03, d*0.8)); },
  // mystery items: a good one, a bad one, the alarm clock ticking and ringing, the charm breaking
  good(){ const t = ac.currentTime; [523, 784, 1047, 1568].forEach((f, i) => tone('sine', f, f, t + i*0.07, 0.35, env(t + i*0.07, 0.2, 0.005, 0.4))); },
  bad(){ const t = ac.currentTime; [311, 233, 165].forEach((f, i) => tone('sawtooth', f, f*0.94, t + i*0.13, 0.25, env(t + i*0.13, 0.16, 0.008, 0.3))); },
  tick(place, k){ const t = ac.currentTime; hiss(t, 0.02, 'bandpass', k % 2 ? 2600 : 3400, 6, env(t, 0.5, 0.001, 0.03, place)); },
  ring(place){ const t = ac.currentTime; for (let k = 0; k < 9; k++){ const s = t + k*0.055; tone('square', 2090, 2090, s, 0.04, env(s, 0.2, 0.002, 0.05, place)); tone('triangle', 2790, 2790, s, 0.04, env(s, 0.25, 0.002, 0.05, place)); } },
  blocked(){ const t = ac.currentTime; tone('sine', 150, 40, t, 0.5, env(t, 0.8, 0.004, 0.6)); [1319, 1760, 2637].forEach((f, i) => tone('triangle', f, f*0.99, t + i*0.04, 0.9, env(t + i*0.04, 0.18, 0.004, 1))); },
  // the vision in the theatre: a big switch, a slow creak while the head turns, the lamp bursting
  spotlight(place){ const t = ac.currentTime; tone('square', 140, 60, t, 0.05, env(t, 0.7, 0.002, 0.07, place)); hiss(t, 0.05, 'bandpass', 1800, 1, env(t, 0.7, 0.001, 0.06, place)); tone('sawtooth', 100, 100, t + 0.05, 2, env(t + 0.05, 0.05, 0.1, 2.1, place)); },
  creak(place){ const t = ac.currentTime; for (let k = 0; k < 13; k++){ const s = t + k*0.13 + Math.random()*0.04; hiss(s, 0.035, 'bandpass', 520 + k*22 + Math.random()*160, 9, env(s, 0.9, 0.003, 0.05, place)); } },
  bang(place){ const t = ac.currentTime; tone('sine', 120, 26, t, 1.1, env(t, 1, 0.002, 1.2, place)); hiss(t, 0.35, 'lowpass', 2400, 0.7, env(t, 1, 0.001, 0.4, place)); for (let k = 0; k < 9; k++){ const s = t + 0.12 + Math.random()*0.7; tone('triangle', 3000 + Math.random()*3500, 2500, s, 0.07, env(s, 0.09, 0.001, 0.09, place)); } },
  // one note of an old, slightly out-of-tune upright piano
  piano(place, midi){ const t = ac.currentTime, f = 440*2**((midi - 69)/12);
    for (const [m, v, d] of [[1, .5, 2.6], [1.004, .3, 2.2], [2.003, .2, 1.4], [3.01, .1, .9], [4.02, .05, .6]]) tone(m === 1 ? 'triangle' : 'sine', f*m, f*m, t, d, env(t, v, 0.006, d, place)); hiss(t, 0.04, 'bandpass', 900, 1, env(t, 0.12, 0.002, 0.05, place)); },
  // boots: heavy when it runs; now and then the keys on its belt jingle
  step(place, run){ const t = ac.currentTime; tone('sine', run ? 105 : 80, 38, t, 0.16, env(t, run ? 0.75 : 0.5, 0.004, 0.19, place)); hiss(t, 0.07, 'lowpass', run ? 900 : 520, 0.7, env(t, 0.3, 0.003, 0.08, place)); },
  keys(place){ const t = ac.currentTime; for (let k = 0; k < 5; k++){ const s = t + k*0.035 + Math.random()*0.03; tone('triangle', 3200 + Math.random()*2600, 3000 + Math.random()*1500, s, 0.09, env(s, 0.07, 0.002, 0.11, place)); } },
  walk(run){ const t = ac.currentTime; hiss(t, 0.06, 'lowpass', run ? 750 : 480, 0.8, env(t, run ? 0.16 : 0.07, 0.004, 0.08)); },
  beat(v){ const t = ac.currentTime; for (const [dt, k] of [[0, 1], [0.17, 0.7]]) tone('sine', 68, 40, t + dt, 0.13, env(t + dt, v*k, 0.012, 0.17)); },
  door(place, shut){ const t = ac.currentTime; const g = env(t, 0.1, 0.05, 0.42, place), o = tone('sawtooth', 190, shut ? 120 : 270, t, 0.4, (() => { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 850; b.Q.value = 7; b.connect(g); return b; })()); o.detune.value = Math.random()*300; if (shut) tone('sine', 120, 45, t + 0.4, 0.12, env(t + 0.4, 0.45, 0.004, 0.16, place)); },
  caught(){ const t = ac.currentTime; tone('sine', 150, 28, t, 0.9, env(t, 1, 0.004, 1)); hiss(t, 0.5, 'lowpass', 500, 1, env(t, 0.6, 0.005, 0.5)); tone('sawtooth', 233, 110, t, 0.8, env(t, 0.18, 0.01, 0.8)); tone('sawtooth', 247, 104, t, 0.8, env(t, 0.18, 0.01, 0.8)); },
  item(){ const t = ac.currentTime; [659, 880, 1319].forEach((f, i) => tone('triangle', f, f, t + i*0.09, 0.3, env(t + i*0.09, 0.2, 0.006, 0.35))); },
  click(){ const t = ac.currentTime; hiss(t, 0.02, 'highpass', 2500, 1, env(t, 0.25, 0.001, 0.025)); },
  beep(place){ const t = ac.currentTime; tone('sine', 1760, 1760, t, 0.11, env(t, 0.14, 0.008, 0.13, place)); },   // a battery nearby
  spare(){ const t = ac.currentTime; for (const d of [0, 0.09, 0.31, 0.7, 1.15, 1.6]) hiss(t + d, 0.05, 'bandpass', 3200 + Math.random()*1500, 3, env(t + d, 0.12, 0.002, 0.06)); tone('sawtooth', 100, 92, t, 1.9, env(t, 0.03, 0.02, 1.95)); },   // crackle of the empty flashlight
  buzz(place){ const t = ac.currentTime, g = env(t, 0.05, 0.01, 0.16, place); tone('square', 120, 120, t, 0.14, g); hiss(t, 0.1, 'highpass', 4000, 1, env(t, 0.05, 0.002, 0.1, place)); },
  won(){ const t = ac.currentTime; [392, 523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, t + i*0.13, 0.6, env(t + i*0.13, 0.22, 0.01, 0.7))); },
  over(){ const t = ac.currentTime; [196, 185, 147].forEach((f, i) => tone('sawtooth', f, f*0.97, t + i*0.4, 0.8, (() => { const b = ac.createBiquadFilter(); b.frequency.value = 600; b.connect(env(t + i*0.4, 0.3, 0.03, 0.9)); return b; })())); },
});
// low wind in an empty building, for as long as a game runs
let wind = null;
export function ambience(on){
  if (!ac) return;
  if (on && !wind){
    const g = ac.createGain(), s = ac.createBufferSource(), f = ac.createBiquadFilter(), l = ac.createOscillator(), lg = ac.createGain(), o = ac.createOscillator(), og = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 260; f.Q.value = 1.6; l.frequency.value = 0.07; lg.gain.value = 130; l.connect(lg).connect(f.frequency); og.gain.value = 0.25; o.frequency.value = 49;
    g.gain.value = 0; g.gain.setTargetAtTime(0.11, ac.currentTime, 1.5); s.connect(f).connect(g); o.connect(og).connect(g); g.connect(out); for (const n of [s, l, o]) n.start(); wind = {g, n:[s, l, o]};
  } else if (!on && wind){ const w = wind; wind = null; w.g.gain.setTargetAtTime(0, ac.currentTime, 0.4); for (const n of w.n) n.stop(ac.currentTime + 2.5); }
}
