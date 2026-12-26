// The screams of the restroom easter egg: a shriek (ghost-sound.js) and then words from the browser's own speech voices.
// A recording in sounds/scream_f.mp3 or sounds/scream_m.mp3 is played instead, if it is there.
import * as snd from './ghost-sound.js';

export const WORDS = '啊！有色狼！';
export const VOICE = {
  f: {pitch:1.6, rate:1.2, names:/曉臻|晓臻|曉雨|晓雨|HsiaoChen|HsiaoYu|Hanhan|Yating/i, file:'sounds/scream_f.mp3'},
  m: {pitch:0.6, rate:1.1, names:/雲哲|云哲|YunJhe|Zhiwei/i, file:'sounds/scream_m.mp3'},
};
const VOLUME = 1, WORDS_AFTER_S = 0.55;                                   // the words start this long after the shriek
const synth = globalThis.speechSynthesis;
const chosen = {f:null, m:null}, clips = {f:null, m:null};
let files = null, told = [], speaking = null;

// best voice for one sex: Taiwanese before other Chinese ones, then the right gender by name, then at least not the other gender
export function chooseVoice(list, sex){
  const lang = v => v.lang.replace('_', '-'), zh = list.filter(v => /^(zh|cmn)/i.test(lang(v))), tw = v => /TW|Hant(?!-HK)/i.test(lang(v)), other = VOICE[sex === 'f' ? 'm' : 'f'].names;
  const score = v => (VOICE[sex].names.test(v.name) ? 8 : 0) + (tw(v) ? 4 : 0) + (other.test(v.name) ? 0 : 2) + (/^(zh|cmn)(-(Hans|CN|TW|Hant))*$/i.test(lang(v)) ? 1 : 0);
  return zh.reduce((a, b) => !a || score(b) > score(a) ? b : a, null);
}
function choose(){ const list = synth?.getVoices() ?? []; for (const s of ['f', 'm']) chosen[s] = chooseVoice(list, s); for (const f of told) f(); }
// call at the start of a game, in a click handler: chooses the voices now and again whenever the browser has loaded more of them
export function prepare(onChange){
  if (onChange) told.push(onChange);
  if (!files){
    files = Promise.all(['f', 'm'].map(s => fetch(VOICE[s].file).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && snd.decode(b)).then(c => { clips[s] = c || null; }).catch(() => {}))).then(choose);
    synth?.addEventListener?.('voiceschanged', choose);
    if (synth && globalThis.navigator?.userActivation?.hasBeenActive){ const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); }   // phones only allow speech later on if the first one starts in a tap
  }
  choose();
}
export const voiceOf = s => clips[s] ? {file:VOICE[s].file} : chosen[s] ? {name:chosen[s].name, lang:chosen[s].lang} : null;
let wait = 0;
export function scream(s){
  hush(); if (snd.isMuted()) return;
  if (clips[s]) return snd.clip(clips[s]);
  snd.sound('shriek', s);
  if (chosen[s]) wait = setTimeout(() => {
    speaking = Object.assign(new SpeechSynthesisUtterance(WORDS), {voice:chosen[s], lang:chosen[s].lang, pitch:VOICE[s].pitch, rate:VOICE[s].rate, volume:VOLUME});
    synth.speak(speaking);
  }, WORDS_AFTER_S*1000);
}
export function hush(){ clearTimeout(wait); snd.stopClip(); if (speaking && synth.speaking) synth.cancel(); speaking = null; }

// ---------- ?voicetest ----------
export function voiceTest(){
  document.title = 'Voice test 聲音測試'; document.body.className = '';
  document.body.innerHTML = `<style>html,body{overflow:auto;height:auto}body{background:#f3f5f1;color:#1d2a1f;padding:32px 20px}main{max-width:560px;margin:auto}h1{font-size:26px;margin:0 0 4px}button{font:800 17px "Noto Sans TC",sans-serif;padding:14px 22px;min-height:48px;border:0;border-radius:999px;color:#fff;background:#d6336c;cursor:pointer}button.m{background:#1e63b5}button:focus-visible{outline:3px solid #ffd34d;outline-offset:3px}section{margin:22px 0;padding-top:18px;border-top:1px solid #cfd8cc}p{margin:8px 0 0}small{color:#4a5a4d}</style>
    <main><h1>聲音測試 Voice test</h1><small>The restroom screams in ghost mode. 鬼模式的廁所尖叫聲</small>
    <section><button type="button" data-s="f">女聲尖叫 Female scream</button><p id="vf"></p></section><section><button type="button" class="m" data-s="m">男聲尖叫 Male scream</button><p id="vm"></p></section>
    <section><b>All Chinese voices in this browser 這個瀏覽器的中文語音</b><p id="all"></p></section></main>`;
  const show = () => {
    for (const s of ['f', 'm']){ const v = voiceOf(s); document.getElementById('v' + s).textContent = !v ? 'No Chinese voice: only the shriek 沒有中文語音，只有尖叫聲' : v.file ? `Recording 錄音: ${v.file}` : `Voice 語音: ${v.name} (${v.lang}), pitch ${VOICE[s].pitch}, rate ${VOICE[s].rate}`; }
    document.getElementById('all').textContent = (synth?.getVoices() ?? []).filter(v => /^(zh|cmn|yue)/i.test(v.lang)).map(v => `${v.name} (${v.lang})`).join(', ') || '–';
  };
  document.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { snd.start(); scream(b.dataset.s); }));
  prepare(show);
}
