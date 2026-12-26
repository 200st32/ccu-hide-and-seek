// Rule tests for ghost-game.js in an empty 80 × 80 m field with optional walls. Used by sac.html?test, and runs in Node too.
import { GAME, PIANO_TUNES, MYSTERY, createGame, buildNav } from './ghost-game.js';
import { chooseVoice } from './ghost-voice.js';

// walls: [x0, z0, x1, z1] boxes; bushes: [x, z, r]
export function fieldWorld(walls = [], bushes = []){
  const hit = (x, z, r) => walls.some(w => x > w[0] - r && x < w[2] + r && z > w[1] - r && z < w[3] + r);
  const line = (a, b, r) => { const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)/0.1)); for (let i = 0; i <= n; i++) if (hit(a.x + (b.x - a.x)*i/n, a.z + (b.z - a.z)*i/n, r)) return false; return true; };
  return {exitSide:(x, y, z) => x > 30 && x < 33 ? 'in' : x >= 33 && x < 36 ? 'out' : null, inArea:(x, y, z) => Math.abs(x) < 40 && Math.abs(z) < 40, sees:(a, b) => line(a, b, 0), reaches:(a, b) => line(a, b, 0), walkable:(a, b) => line(a, b, 0.3),
    bushAt:(x, y, z) => { const i = bushes.findIndex(b => Math.hypot(x - b[0], z - b[1]) < b[2]); return i < 0 ? null : i; },
    move:(p, dx, dz) => { if (!hit(p.x + dx, p.z, 0.3)) p.x += dx; if (!hit(p.x, p.z + dz, 0.3)) p.z += dz; }};
}
export function runRuleTests(){
  const out = [], check = (name, ok, info = '') => out.push([ok, 'Rule: ' + name, info]);
  const DT = 1/60;
  const take = (game, pl) => { const t = game.target(pl); return t ? game.update(DT, {...pl, pick:t.id}) : []; };          // press the button, if there is one
  function setup({walls, bushes, at = [0, 0, 10], light = true, heading = 0} = {}){
    const world = fieldWorld(walls, bushes), nodes = []; for (let x = -30; x <= 30; x += 10) for (let z = -30; z <= 30; z += 10) if (world.walkable({x, z}, {x, z})) nodes.push({x, y:0, z});
    const pl = {x:at[0], y:at[1], z:at[2], light}, game = createGame({world, nav:buildNav(world, nodes, 15), player:pl, rng:() => 0.37}), g = game.addGhost({x:0, y:0, z:0});
    g.heading = heading; const log = [];
    const run = (s, f) => { for (let t = 0; t < s - 1e-9; t += DT){ f?.(t); for (const e of game.update(DT, pl)) log.push({...e, t:game.time}); } };
    return {game, g, pl, log, run, world, has:n => log.find(e => e.type === n)};
  }
  const spotted = o => { const s = setup(o); s.run(DT); return !!s.has('spotted'); };
  const polar = (deg, d) => [Math.sin(deg*Math.PI/180)*d, 0, Math.cos(deg*Math.PI/180)*d];
  check('sees at 24 m, not at 26 m (light on)', spotted({at:[0, 0, 24]}) && !spotted({at:[0, 0, 26]}));
  check('sees at 11.5 m, not at 13 m (light off)', spotted({at:[0, 0, 11.5], light:false}) && !spotted({at:[0, 0, 13], light:false}));
  check('cone: 54° yes, 56° no, behind no', spotted({at:polar(54, 8)}) && spotted({at:polar(-54, 8)}) && !spotted({at:polar(56, 8)}) && !spotted({at:polar(180, 8)}));
  { const k = d => { const s = setup({at:[0, 0, d]}); s.pl.kneel = true; s.run(DT); return !!s.has('spotted'); }, kd = d => { const s = setup({at:[0, 0, d], light:false}); s.pl.kneel = true; s.run(DT); return !!s.has('spotted'); };
    check('kneeling: sight 40 % shorter (15 m, 7.2 m in the dark)', k(14.8) && !k(15.2) && kd(7) && !kd(7.4)); }
  { const s = setup({at:[0, 0, 5]}); s.pl.kneel = true; s.run(3); check('a kneeling player can be caught', s.game.lives < GAME.LIVES); }
  check('a wall blocks sight', !spotted({walls:[[-3, 4, 3, 5]]}));
  check('a bush hides the player', !spotted({bushes:[[0, 10, 1]]}));
  { const s = setup({bushes:[[0, 14, 1]]}); s.run(0.3); s.pl.z = 14; s.run(1.6); check('a bush does not help if the ghost saw them go in', s.game.lives === GAME.LIVES - 1 || s.g.visible, `lives ${s.game.lives}`); }
  { const s = setup({at:[0, 0, 20]}); s.run(0.45); const a = s.g.pos.z; s.run(0.55); const b = s.g.pos.z, z0 = b; s.run(0.5);
    check('screams 0.5 s on the spot, then runs at 8.25 m/s', a === 0 && Math.abs((s.g.pos.z - z0)/0.5 - GAME.CHASE_SPEED) < 0.2, `${((s.g.pos.z - z0)/0.5).toFixed(2)} m/s`); }
  { const s = setup({at:[0, 0, -20]}); s.g.path = [{x:0, y:0, z:30}]; s.run(2); check('patrols at 3 m/s', Math.abs(s.g.pos.z - 6) < 0.15, `${(s.g.pos.z/2).toFixed(2)} m/s`); }
  // turn stop: the player jumps to a new direction as seen from the running ghost
  const turn = deg => { const s = setup({at:[0, 0, 20]}); s.run(1); const [dx, , dz] = polar(deg, 12); s.g.visible = true; s.pl.x = s.g.pos.x + dx; s.pl.z = s.g.pos.z + dz;
    // the rule is about the ghost's own turn, so let it know where the player went even when that is outside its cone
    s.g.lastSeen = {x:s.pl.x, y:0, z:s.pl.z}; s.g.path = []; s.run(0.2); return s; };
  { const s = turn(50); check('a 50° turn in a chase does not stop it', !s.has('turnstop') && s.g.state === 'chase'); }
  { const s = turn(75), t = s.has('turnstop'); const p = {...s.g.pos}; s.run(0.75); const still = Math.hypot(s.g.pos.x - p.x, s.g.pos.z - p.z) < 0.01; s.run(0.3);
    check('a 75° turn stops it for 1 s, then it runs on', !!t && still && Math.hypot(s.g.pos.x - p.x, s.g.pos.z - p.z) > 0.5); }
  { const s = setup({at:[0, 0, 5]}); s.run(2); const c = s.has('caught'), immuneFor = s.game.immune, p = {...s.g.pos}; 
    check('catch: one life lost, only once', !!c && s.game.lives === GAME.LIVES - 1);
    s.run(5 - (s.game.time - c.t) - 0.1); const frozen = s.g.state === 'frozen' && s.g.pos.x === p.x && s.g.pos.z === p.z; s.run(0.2); const awake = s.g.state !== 'frozen';
    s.run(1.8); const safe = s.game.lives === GAME.LIVES - 1; const v = () => s.has('vulnerable'); s.run(0.2);
    check('catch: ghost frozen 5 s, player immune until 7 s', frozen && awake && safe && !!v() && Math.abs(v().t - c.t - 7) < 0.05, `immune ends ${(v()?.t - c.t).toFixed(2)} s after the catch`);
    s.run(30); check('standing still loses all 3 lives → game over', s.game.status === 'over' && s.game.lives === 0); const n = s.log.length; s.run(1); check('nothing happens after game over', s.log.length === n); }
  { const s = setup({at:[0, 0, 12]}); s.run(0.6); s.pl.x = 500; s.run(8); const l = s.has('lost');
    s.run(5); const pt = s.has('patrol'); check('lost: runs to the last seen place, searches 8 s, patrols', !!l && !!pt && Math.abs(pt.t - l.t - 8) < 0.05, `${(pt?.t - l?.t).toFixed(2)} s`); }
  { const s = setup({at:[0, 0, 12], walls:[[-4, 5, 4, 6]]}); s.g.state = 'chase'; s.g.lastSeen = {x:0, y:0, z:12}; s.run(6); check('finds the way round a wall to the player', s.game.lives < GAME.LIVES); }
  { const s = setup({at:[0, 0, 0.9], walls:[[-4, 0.35, 4, 0.6]], heading:Math.PI}); s.g.state = 'frozen'; s.g.timer = 0.1; s.run(0.3); check('no catch through a wall', s.game.lives === GAME.LIVES); }
  { const world = fieldWorld(), nodes = []; for (const y of [0, 4, 8]) for (let x = -30; x <= 30; x += 10) nodes.push({x, y, z:0});
    const pl = {x:-25, y:0, z:30, light:false}, game = createGame({world, nav:{nodes, links:nodes.map(() => [])}, player:pl}), at = [], clock = []; game.addGhost({x:30, y:0, z:0});
    for (let t = 0.5; t <= 1000; t += 0.5){ for (const e of game.update(0.5, pl)) if (e.type === 'newghost') at.push([t, e.count, game.ghosts[e.ghost].pos.y]); if (t === 299 || t === 301 || t === 599 || t === 601) clock.push(game.timeLeft); }
    check('a new ghost at 5:00 and at 10:00, never more than 3', at.length === 2 && Math.abs(at[0][0] - 300) <= 0.5 && Math.abs(at[1][0] - 600) <= 0.5 && at[0][1] === 2 && at[1][1] === 3 && game.ghosts.length === GAME.MAX_GHOSTS, at.map(a => a[0] + ' s').join(', '));
    check('the countdown restarts at 5:00 once, then ends', Math.abs(clock[0] - 1) < 0.6 && Math.abs(clock[1] - 299) < 0.6 && Math.abs(clock[2] - 1) < 0.6 && clock[3] === 0 && game.timeLeft === 0, clock.map(c => c.toFixed(1)).join(', '));
    check('new ghosts start on another floor', at.every(a => a[2] >= 4)); }
  { const items = [1, 2, 3, 4, 5].map(i => ({id:'i' + i, spots:[{x:-20 + i*5, y:0.8, z:20}, {x:-20 + i*5, y:0.8, z:-20}]})), world = fieldWorld([[-6, 18.8, -4, 19]]);
    const play = seed => { let s = seed; return createGame({world, nav:buildNav(world, [{x:0, y:0, z:0}], 1), player:{x:0, y:0, z:0, light:true}, items, rng:() => (s = s*16807 % 2147483647)/2147483647}); };
    const both = new Set(); for (let s = 1; s < 60; s++) play(s*7919).items.forEach((it, i) => both.add(i + ':' + Math.sign(it.spot.z)));
    check('each item uses 1 of its 2 spots, both come up', both.size === 10);
    const game = play(5), log = [], walk = (x, z) => { const a = {...at}; for (let i = 1; i <= 60; i++){ at = {x:a.x + (x - a.x)*i/60, y:0, z:a.z + (z - a.z)*i/60, light:true}; log.push(...game.update(1/10, at)); } }; let at = {x:0, y:0, z:0};
    walk(32, 0); walk(35, 0); check('leaving without all 5 items does not win', game.status === 'playing' && log.some(e => e.type === 'notyet' && e.missing === 5)); walk(35, 8); walk(20, 8);
    for (const it of game.items){ walk(it.spot.x, 0); const n = game.items.filter(i => i.found).length, side = Math.sign(it.spot.z), wall = Math.abs(it.spot.x + 5) < 0.1 && side > 0; walk(it.spot.x, it.spot.z - side*1.7); if (game.target(at)) log.push({type:'early'}); if (wall){ walk(it.spot.x, it.spot.z - 1.5); if (game.target(at)) log.push({type:'early'}); }
      walk(it.spot.x, it.spot.z + (wall ? 1 : -side*1.3)); const to = wall ? Math.PI : side > 0 ? 0 : Math.PI, see = deg => !!game.target({...at, look:to + deg*Math.PI/180}); if (!see(45) || !see(-45) || see(55) || see(180)) log.push({type:'angle'});
      if (game.items.filter(i => i.found).length !== n) log.push({type:'auto'}); log.push(...take(game, at)); walk(it.spot.x, 0); }
    check('pick-up button: within 1.6 m, not through a wall', log.filter(e => e.type === 'item').length === 5 && log.filter(e => e.type === 'allfound').length === 1 && !log.some(e => e.type === 'early'));
    check('pick-up button: only when looking at it (45° yes, 55° no)', !log.some(e => e.type === 'angle')); check('nothing is picked up by itself', !log.some(e => e.type === 'auto'));
    walk(38, 0) ; const fast = game.status; check('all 5 items + out through the exit = win', fast === 'won' && log.at(-1).type === 'won'); }
  { const s = setup({at:[0, 0, 5]}); s.game.items = [{id:'table', spot:{x:0.3, y:0.8, z:6}, found:false}, {id:'floor', spot:{x:0.3, y:0, z:6}, found:false}, {id:'left', spot:{x:-0.6, y:0.8, z:6}, found:false}];
    const see = (x, y, z) => { const v = {x:0.5, y:1.8, z:2}, l = Math.hypot(x - v.x, y - v.y, z - v.z); return s.game.target({...s.pl, look:0, view:{...v, dx:(x - v.x)/l, dy:(y - v.y)/l, dz:(z - v.z)/l}})?.id; };
    check('pick-up follows the screen centre (left / table / floor below it)', see(-0.6, 0.8, 6) === 'left' && see(0.3, 0.8, 6) === 'table' && see(0.3, 0, 6) === 'floor', [see(-0.6, 0.8, 6), see(0.3, 0.8, 6), see(0.3, 0, 6)].join(' ')); }
  { const s = setup({at:[0, 0, 5]}); s.game.items = [{id:'a', spot:{x:0, y:0.8, z:5}, found:false}]; s.log.push(...take(s.game, s.pl)); s.run(3); check('caught: collected items are kept', s.game.lives < GAME.LIVES && s.game.items[0].found); }
  { const s = setup({at:[0, 0, 20], light:false}); s.game.battery = 0; const press = () => { for (const e of s.game.update(DT, {...s.pl, spark:true})) s.log.push({...e, t:s.game.time}); }, count = n => s.log.filter(e => e.type === n).length;
    s.g.path = [{x:0, y:0, z:30}]; s.run(0.5); const dark = !s.has('spotted') && s.g.heading === 0; press(); const t0 = s.game.time; s.run(0.1); check('empty flashlight: the ghost sees the weak light from 20 m, not the dark player', dark && s.has('spare') && !!s.has('spotted'));
    s.pl.x = 500; press(); s.run(2.2); const off = s.has('spareoff'); press(); s.run(5.6); press(); const early = count('spare'); s.run(0.4); press(); const again = s.log.filter(e => e.type === 'spare').at(-1);
    check('empty flashlight: 2 s of light, then 6 s nothing', Math.abs(off.t - t0 - 2) < 0.05 && early === 1 && count('spare') === 2 && again.t - off.t >= 6, `${(off.t - t0).toFixed(2)} s, again after ${(again.t - off.t).toFixed(2)} s`);
    const f = setup({at:[0, 0, 20], light:false}); f.game.update(DT, {...f.pl, spark:true}); check('no weak light while there is battery left', f.game.spare === 0); }
  { const s = setup({at:[0, 0, -30], light:false}), far = s.game.addGhost({x:35, y:0, z:35}); s.pl.sex = 'm'; s.world.restroomAt = (x, y, z) => z < -32 ? {id:'f0', sex:'f'} : x > 30 && z < 0 ? {id:'m0', sex:'m'} : null;
    s.run(0.1); const quiet = !s.has('peep'); s.pl.z = -34; s.run(0.1); const v = s.has('peep'), came = s.has('heard'), t0 = s.game.time; s.pl.x = 32; s.pl.z = -10; s.run(0.1); s.pl.x = 0; s.pl.z = -34; s.run(0.1); const n = s.log.filter(e => e.type === 'peep').length; s.pl.x = 500; s.run(9);
    check('restroom: a man in the women’s room, a female voice, once per game, not in the men’s room', quiet && v?.voice === 'f' && n === 1);
    check('a noise brings only the nearest ghost, which then searches there', came?.ghost === 0 && far.state === 'patrol' && s.g.state === 'search' && Math.hypot(s.g.pos.x, s.g.pos.z + 34) < 16, `${s.g.state} at (${s.g.pos.x.toFixed(1)}, ${s.g.pos.z.toFixed(1)})`); }
  { const s = setup({at:[0, 0, -30], light:false}); s.world.pianoRoom = (x, y, z) => z < -32; s.world.piano = {x:5, y:1, z:-36}; s.pl.look = 0; const n = k => s.log.filter(e => e.type === k).length, go = z => { s.pl.x = 0; s.pl.z = z; };
    s.g.state = 'frozen'; s.g.timer = 1e9; s.run(0.1); const quiet = !n('piano'); go(-34); s.run(3); const plays = !!s.game.piano; s.pl.light = true; s.pl.look = Math.PI; s.run(0.5); const past = !!s.game.piano; s.pl.look = Math.atan2(5, -2); s.run(0.05);
    check('piano: plays when the player walks in, stops when the light hits it (not beside it)', quiet && plays && past && n('pianostop') === 1 && !s.game.piano);
    s.pl.light = false; go(-30); s.run(1); go(-34); s.run(50); const soon = n('piano'); go(-30); s.run(8); go(-34); s.run(0.1); const again = n('piano'); s.run(8); check('piano: at most once every 60 s, and it ends by itself', soon === 1 && again === 2 && n('pianoend') === 1 && s.log.filter(e => e.type === 'piano')[1].t - s.has('piano').t >= 60);
    check('piano: 3 melodies of 4 to 8 notes', PIANO_TUNES.length === 3 && PIANO_TUNES.every(t => t.length >= 4 && t.length <= 8)); }
  { const world = fieldWorld(), nodes = []; for (let x = -30; x <= 30; x += 10) for (let z = -30; z <= 30; z += 10) nodes.push({x, y:0, z}); const nav = {...buildNav(world, nodes, 15), spots:nodes.map((n, i) => ({x:n.x + 1, y:0.8, z:n.z, floor:i % 4}))};
    const start = (seed, at = {x:0, y:0, z:-34}) => { let r = seed; const pl = {...at, light:false}, game = createGame({world, nav, player:pl, items:[{id:'q', spots:[{x:1, y:0.8, z:0}]}], rng:() => (r = r*16807 % 2147483647)/2147483647}), log = []; const run = s => { for (let t = 0; t < s - 1e-9; t += DT) for (const e of game.update(DT, pl)) log.push({...e, t:game.time}); };
      return {game, pl, log, run, n:k => log.filter(e => e.type === k).length, eat:kind => { const home = {...pl}, m = game.mystery.find(m => m.kind === kind); game.immune = 1e9; Object.assign(pl, {x:m.x, y:0, z:m.z}); game.update(DT, pl); log.push(...game.update(DT, {...pl, pick:m.id})); Object.assign(pl, home); game.update(DT, pl); game.immune = 0; return m; }}; };
    const sites = []; let shared = 0; for (let k = 1; k <= 50; k++){ const g = start(k*7919).game, all = [...g.mystery, ...g.batteries, g.items[0].spot].map(o => o.x + ',' + o.z); sites.push(g.mystery.map(m => m.x + ',' + m.z).join()); if (g.mystery.length !== 6 || new Set(all).size !== all.length) shared++; }
    check('mystery: one of each of 6 kinds, random places, never shared with a battery or item', !shared && new Set(sites).size > 45 && MYSTERY.length === 6);
    { const s = start(5), m = s.game.mystery[0]; Object.assign(s.pl, {x:m.x, z:m.z}); s.run(0.5); check('mystery: only with the button, used at once, does not come back', s.game.mystery.length === 6 && (s.eat('tea'), s.run(60), s.game.mystery.length === 5 && s.n('mystery') === 1)); }
    { const s = start(5); s.eat('tea'); s.eat('bento'); const both = s.game.effects.tea > 9.9 && s.game.effects.bento > 9.9; s.run(9.8); const on = s.game.effects.tea > 0 && s.game.effects.bento > 0; s.run(0.3); check('mystery: bubble tea and bento last 10 s', both && on && !s.game.effects.tea && !s.game.effects.bento); }
    { const s = start(5); s.eat('charm'); const had = s.game.shield, g = s.game.addGhost({x:0, y:0, z:-33.5}); s.run(0.1); const saved = s.n('blocked') === 1 && s.game.lives === GAME.LIVES && g.state === 'frozen' && !s.game.shield; s.run(4.8); const still = g.state === 'frozen'; s.run(40); check('mystery: the lucky charm blocks one catch, the next one counts', had && saved && still && s.n('caught') >= 1 && s.game.lives < GAME.LIVES); }
    { const s = start(5), a = s.game.addGhost({x:0, y:0, z:-5}), b = s.game.addGhost({x:30, y:0, z:30}); s.eat('green'); const p = {...a.pos}; const hit = a.state === 'frozen' && b.state !== 'frozen'; s.run(4.8); const still = a.state === 'frozen' && a.pos.x === p.x && a.pos.z === p.z; s.run(0.3); check('mystery: the green snack freezes the nearest ghost for 5 s', hit && still && a.state !== 'frozen' && s.game.lives === GAME.LIVES); }
    { const s = start(5, {x:500, y:0, z:0}), a = s.game.addGhost({x:35, y:0, z:-30}), b = s.game.addGhost({x:-35, y:0, z:-30}); s.game.mystery.find(m => m.kind === 'yellow'); s.eat('yellow'); const f = a.fast > 0 ? a : b, other = f === a ? b : a, pace = (g, t) => { g.state = 'patrol'; g.pos.x = 0; g.pos.z = -30; g.path = [{x:0, y:0, z:30}]; g.next = null; const z = g.pos.z; s.run(t); return (g.pos.z - z)/t; };
      const v = pace(f, 2), w = pace(other, 2); s.run(6.2); const slow = pace(f, 2); check('mystery: the yellow snack makes the nearest ghost 15 % faster for 10 s', Math.abs(v - 3.45) < 0.1 && Math.abs(w - 3) < 0.1 && Math.abs(slow - 3) < 0.1, `${v.toFixed(2)}, the other ${w.toFixed(2)}, later ${slow.toFixed(2)} m/s`); }
    { const s = start(5, {x:500, y:0, z:0}), a = s.game.addGhost({x:35, y:0, z:35}), b = s.game.addGhost({x:-35, y:0, z:-35}), m = s.eat('clock'), near = Math.hypot(a.pos.x - m.x, a.pos.z - m.z) < Math.hypot(b.pos.x - m.x, b.pos.z - m.z) ? a : b; s.run(0.1); const came = near.state === 'check' && s.game.ghosts.filter(g => g.state === 'check').length === 1; s.run(4.6); const rings = !!s.game.ring; s.run(0.5); const quiet = !s.game.ring; let t = 0; while (near.state === 'check' && t < 40){ s.run(0.1); t += 0.1; }
      check('mystery: the clock rings 5 s and brings the nearest ghost', came && rings && quiet && near.state === 'search' && Math.hypot(near.pos.x - m.x, near.pos.z - m.z) < 2); } }
  { const make = (o, seed) => { let r = seed; const world = {...fieldWorld(), theatre:(x, y, z) => z > 10, stage:{x:0, y:0, z:30}}, pl = {x:0, y:0, z:5, light:true, look:0}, game = createGame({world, nav:buildNav(world, [{x:0, y:0, z:0}], 1), player:pl, rng:() => (r = r*16807 % 2147483647)/2147483647, ...o}), log = [];
      return {game, pl, log, run:s => { for (let t = 0; t < s - 1e-9; t += DT) for (const e of game.update(DT, pl)) log.push({...e, t:game.time}); }, n:k => log.filter(e => e.type === k).length}; };
    let shown = 0; for (let k = 1; k <= 400; k++){ const s = make({}, k*7919); s.pl.z = 11; s.run(0.05); shown += s.n('scare'); } check('theatre: the vision comes 35 % of the time', Math.abs(shown/400 - 0.35) < 0.07, `${(shown/4).toFixed(1)} %`);
    const many = make({}, 5); for (let k = 0; k < 40; k++){ many.pl.z = 5; many.run(0.05); many.pl.z = 11; many.run(4.6); } check('theatre: at most once per game', many.n('scare') === 1 && many.n('scarebang') === 1);
    const s = make({alwaysScare:true}, 5); s.pl.z = 11; s.pl.look = Math.PI; s.run(1); const waits = !s.n('scare'); s.pl.look = 0; s.run(0.05); s.pl.z = 29.5; s.run(4.6); const at = k => s.log.find(e => e.type === k).t; s.pl.z = 5; s.run(0.1); s.pl.z = 11; s.run(0.1);
    check('theatre: waits to be looked at, head turns after 2 s, then gone; ?scare brings it every time', waits && Math.abs(at('scareturn') - at('scare') - 2) < 0.05 && Math.abs(at('scarebang') - at('scare') - 4.3) < 0.05 && s.n('scare') === 2);
    check('theatre: the vision is no real ghost and can’t catch', s.game.ghosts.length === 0 && s.game.lives === GAME.LIVES && !s.n('caught')); }
  { const V = (name, lang) => ({name, lang}), win = [V('Microsoft Huihui - Chinese (Simplified, PRC)', 'zh-CN'), V('Microsoft Hanhan - Chinese (Traditional, Taiwan)', 'zh-TW'), V('Microsoft Yating - Chinese (Traditional, Taiwan)', 'zh-TW'), V('Microsoft Zhiwei - Chinese (Traditional, Taiwan)', 'zh-TW'), V('Microsoft Zira', 'en-US')];
    const is = (l, s, re) => re.test(chooseVoice(l, s)?.name ?? 'none');
    check('voices: right gender by name, zh-TW first, any Chinese one otherwise, none without', is(win, 'f', /Hanhan|Yating/) && is(win, 'm', /Zhiwei/) && is([V('Google 國語（臺灣）', 'zh-TW'), win[0]], 'm', /Google/) && is([win[0], win[4]], 'f', /Huihui/) && is([V('Microsoft YunJhe Online', 'zh-TW'), V('Microsoft HsiaoChen Online', 'zh-TW')], 'f', /HsiaoChen/) && chooseVoice([win[4]], 'f') === null); }
  { const world = fieldWorld([[-1, -40, 1, 40]]), nodes = []; for (const y of [0, 4, 8, 12]) for (let x = -35; x <= 35; x += 5) for (let z = -35; z <= 35; z += 5) if (Math.abs(x) > 2) nodes.push({x, y, z});
    const spots = nodes.map(n => ({x:n.x + 1, y:n.y + 0.8, z:n.z, floor:n.y/4}));
    let s = 11; const pl = {x:-30, y:0, z:0, light:true}, game = createGame({world, nav:{nodes, links:nodes.map(() => []), spots}, player:pl, rng:() => (s = s*16807 % 2147483647)/2147483647}), log = []; let T = 0;
    const run = n => { for (let t = 0; t < n - 1e-9; t += DT){ T += DT; for (const e of game.update(DT, pl)) log.push({...e, t:T}); } }, at = n => log.find(e => e.type === n)?.t, even = () => { const n = [0, 1, 2, 3].map(f => game.batteries.filter(b => b.floor === f).length); return Math.max(...n) - Math.min(...n) <= 1; };
    check('5 batteries at the start, spread over the floors, on furniture', game.batteries.length === 5 && even() && game.batteries.every(b => spots.some(s => s.x === b.x && s.y === b.y && s.z === b.z)));
    const first = game.batteries[0], go = b => Object.assign(pl, {x:b.x, y:b.y - 0.8, z:b.z}), home = {...pl};
    pl.light = false; go(first); const press = () => { for (const e of take(game, pl)) log.push({...e, t:T}); }, says = game.target(pl); press(); check('a full flashlight leaves the battery there', says?.full === true && game.batteries.length === 5 && game.battery === 120); go(home); run(5); const same = game.battery;
    pl.light = true; run(30); check('the battery drains only while the light is on', same === 120 && Math.abs(game.battery - 90) < 0.1, `${game.battery.toFixed(1)} s left after 30 s of light`);
    go(first); run(DT*2); const auto = game.batteries.length !== 5; press(); check('a battery adds 60 s, up to full, and only with the button', !auto && game.batteries.length === 4 && game.battery > 119.9 && game.battery <= 120); go(home);
    pl.light = false; run(19.5); const before = game.batteries.length; run(1); check('a new battery comes 20 s later, floors stay even', before === 4 && game.batteries.length === 5 && even());
    const t0 = T; pl.light = true; log.length = 0; run(122); check('low at 24 s left, empty after 120 s of light', Math.abs(at('batterylow') - t0 - 96) < 0.2 && Math.abs(at('batteryempty') - t0 - 120) < 0.2 && game.battery === 0, `${(at('batterylow') - t0).toFixed(1)} s, ${(at('batteryempty') - t0).toFixed(1)} s`);
    let bad = 0, n = 0; for (let k = 0; k < 60; k++){ const b = game.batteries[k % 5]; if (!b) { bad++; break; } go(b); game.battery = 10; pl.light = false; run(DT*2); press(); Object.assign(pl, {x:(k*7 % 60) - 30.5, y:(k % 4)*4, z:(k*13 % 60) - 30}); const old = new Set(game.batteries); game.respawn = [DT/2]; run(DT*2); for (const c of game.batteries) if (!old.has(c)){ n++; if (Math.hypot(c.x - pl.x, c.y - pl.y, c.z - pl.z) < 25 || world.sees({x:pl.x, z:pl.z}, c)) bad++; } if (game.batteries.length > 5 || (game.batteries.length === 5 && !even())) bad++; if (game.batteries.length < 5){ run(1); } }
    check('new batteries: 25 m away, out of sight, never more than two on a floor', !bad && n > 30, `${n} placed, ${bad} bad`); }
  return out;
}
