// Ghost mode: the ghost's brain and the game rules (see docs/GAMEPLAY.md). No Three.js, no DOM, no globals, so the same file
// can run on the multiplayer server. The caller passes in a `world` that answers questions about the building:
//   inArea(x, y, z)            may the ghost be here? (also: does it care about a player who is here?)
//   sees(a, b)                 is the straight line between two points free of walls?
//   reaches(a, b)              … free of walls and glass? (furniture doesn't count: for picking things up)
//   bushAt(x, y, z)            id of the bush covering this spot, or null
//   move(p, dx, dz, climb)     move body p with collision, following the floor (climb: may also get onto counters, planters …)
//   walkable(a, b, climb)      can a body walk straight from a to b? (closed doors don't count: the ghost opens them)
//   exitSide(x, y, z)          'in' just inside the exit doorway, 'out' just outside it, else null
//   restroomAt(x, y, z)        {id, sex} of the restroom at this point ('m' = men's, 'f' = women's), or null
//   pianoRoom(x, y, z), piano  is this point in the piano room? the point where the piano's keys are
//   theatre(x, y, z), stage    is this point in the audience part of the theatre? the centre of the stage
//   doorAhead(p, heading, reach)  closed door in the way (id), or null;  openDoor(id), closeDoor(id)
// Positions are {x, y, z} (y = feet), metres and seconds; heading 0 = +z, like the player.
// The player is {x, y, z, light, kneel, sex, look, pick}: sex = 'm' or 'f', look = heading of the view, pick = id of the thing to pick up now (from game.target),
// spark = true: F pressed with an empty flashlight. view = {x, y, z, dx, dy, dz}: the camera and its direction (unit vector), so that the thing nearest the screen centre is chosen.

export const GAME = {
  LIVES: 3,
  COUNTDOWN_S: 300, MAX_GHOSTS: 3,             // at 0:00 one more ghost appears and the countdown restarts, until there are this many
  SPAWN_MIN_DIST: 40, SPAWN_FLOOR_GAP: 3,      // it appears at least this far away and this much higher / lower than the player
  PATROL_SPREAD: 30,                           // patrolling ghosts keep this far from each other's place and destination (1 m of height = FLOOR_WEIGHT m)
  PICK_DIST: 1.6, PICK_DY: 1.8,                // items and batteries can be picked up from this close …
  PICK_ANGLE_DEG: 50, PICK_CLOSE: 0.5,         // … when the player looks at them within this angle (seen from above), or stands right on top of them
  // ghost movement
  PATROL_SPEED: 3, CHASE_SPEED: 8.25,          // m/s (player: jog 4.5, sprint 7.5)
  TURN_STOP_DEG: 60, TURN_STOP_S: 1,           // in a chase, a sharper turn than this stops it for this long
  TURN_WINDOW_S: 0.35,                         // "a turn" = change of direction within this time (dodging beside it counts too)
  LOOK_TURN_RATE: 4,                           // rad/s, how fast it turns its head / body when not running
  // sight
  SIGHT_CONE_DEG: 110, SIGHT_LIGHT: 25, SIGHT_DARK: 12,   // full cone angle; range with the player's flashlight on / off
  EYE_GHOST: 1.7, EYE_PLAYER: [1.5, 0.8],      // heights: ghost eye; points on the player it can see (head, waist)
  // kneeling
  KNEEL_SPEED: 2, KNEEL_SIGHT: 0.6, EYE_KNEEL: [0.8, 0.4],   // m/s; share of the sight range that is left; points it can see (0.9 would show over a 0.96 m counter)
  KNEEL_CAM: 0.6, KNEEL_LIGHT: 0.6, KNEEL_BLEND: 9,          // camera and flashlight come down this far (m); how fast (1/s)
  // flashlight battery
  BATTERY_S: 120, BATTERY_ADD_S: 60, BATTERY_LOW: 0.2, BATTERY_FULL: 0.995,   // seconds of light; one battery adds; dim below this share; counts as full from here
  BATTERY_COUNT: 5, BATTERY_RESPAWN_S: 20, BATTERY_MIN_DIST: 25,   // batteries in the building, spread evenly over the floors
  BATTERY_GLINT: 15, BATTERY_FAINT: 5,         // glints in the beam up to this distance (m); faintly without the beam up to this one
  BATTERY_BEEP_S: 4, BATTERY_BEEP_DIST: 6,     // a soft beep this often, heard within this distance (m)
  BATTERY_DIM: 0.3,                            // brightness left when almost empty
  SPOT_GAP: 1.5,                               // two things (battery, item) never lie closer together than this (m)
  SPARE_S: 2, SPARE_WAIT_S: 6, SPARE_LIGHT: 0.5,   // empty: F still gives this many seconds of weak light (share of the full beam), then this long nothing. The ghost sees it like a normal light
  // reactions
  SCREAM_S: 0.5, SEARCH_S: 8, SEARCH_RADIUS: 14, SEARCH_LOOK_S: 1.2,   // pause to look around at each search point
  PATROL_MEMORY: 5, PATROL_AVOID: 12,          // don't go back near the last few patrol points
  NOISE_SPEED: 4.5,                            // m/s, how fast a ghost comes to check a noise
  // mystery items
  TEA_S: 10, BENTO_S: 10,                      // no stamina loss / no sprint
  SNACK_FREEZE_S: 5, SNACK_FAST_S: 10, SNACK_FAST: 1.15,     // green: nearest ghost frozen; yellow: nearest ghost this many times faster
  CLOCK_RING_S: 5, CLOCK_TICK_DIST: 5,         // the alarm clock rings; its ticking is heard within this distance (m)
  MYSTERY_GAP: 15,                             // they lie at least this far apart (m; one floor counts as FLOOR_WEIGHT m per metre)
  // the piano that plays by itself
  PIANO_EVERY_S: 60, PIANO_BEAT_S: 0.55,       // not again within this time; length of one beat
  PIANO_LIGHT_M: 15, PIANO_LIGHT_DEG: 22,      // the flashlight hits it from this close, pointing at it within this angle (seen from above)
  PIANO_MIN_S: 1,                              // it always gets to play this long
  // the vision on the theatre stage
  SCARE_CHANCE: 0.6,  SCARE_VIEW_DEG: 40,      // on entering; it waits until the player looks at the stage within this angle
  SCARE_BACK_S: 2, SCARE_TURN_S: 1.8, SCARE_STARE_S: 0.5,    // stands with its back to the player, turns its head, stares, gone
  // catching
  CATCH_DIST: 1.2, CATCH_DY: 1.6, FREEZE_S: 5, IMMUNE_AFTER_FREEZE_S: 2,
  // path following
  REPATH_S: 0.2, REPLAN_DIST: 1.5, ARRIVE: 0.5, STUCK_S: 0.4, HOP_S: 1, CLIMB_DIST: 4, LINK_TRIES: 8, LOOKAHEAD: 14, FLOOR_WEIGHT: 4,   // 1 m up or down counts as 4 m
  PATROL_RADIUS: 45, PATROL_MIN: 8,            // next patrol point is this far away
  DOOR_REACH: 1.2, DOOR_CLOSE: [2.4, 6],       // opens doors this close; closes them again once it is this far past (not in a chase)
  MAX_STEP_S: 1/60,                            // long frames are cut into steps of at most this
};

export const MYSTERY = ['tea', 'charm', 'green', 'bento', 'clock', 'yellow'];      // 3 good, 3 bad; one of each per game
// its melodies, made up for this game: [note (MIDI number, 60 = middle C), beats]
export const PIANO_TUNES = [
  [[57, 1], [60, 1], [64, 1], [63, 2], [60, 1], [57, 3]],
  [[74, 1.5], [73, 0.5], [69, 1], [65, 1], [64, 3]],
  [[64, 1], [59, 1], [60, 1], [67, 1.5], [66, 0.5], [63, 1], [64, 1], [52, 3]],
];
const tuneLength = k => PIANO_TUNES[k].reduce((a, n) => a + n[1], 0)*GAME.PIANO_BEAT_S;

const DEG = Math.PI/180;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const flat = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
const dirTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const copy = p => ({x:p.x, y:p.y, z:p.z});
// angle between the view direction and the line from the camera to p
export const offCentre = (v, p) => { const x = p.x - v.x, y = p.y - v.y, z = p.z - v.z; return Math.acos(Math.max(-1, Math.min(1, (x*v.dx + y*v.dy + z*v.dz)/(Math.hypot(x, y, z) || 1)))); };
const dist3 = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

// ---------- waypoint graph ----------
// nav = {nodes: [{x, y, z, patrol}], links: [[[node, length], …], …], spots: [{x, y, z, floor}]}. spots = free places on furniture that the player can reach.
// Link every pair of nearby nodes a body can walk between.
export function buildNav(world, nodes, maxLink){
  const links = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++){
    const d = dist3(nodes[i], nodes[j]);
    if (d <= maxLink && world.walkable(nodes[i], nodes[j]) && world.walkable(nodes[j], nodes[i])){ links[i].push([j, d]); links[j].push([i, d]); }
  }
  return {nodes, links};
}
const away = (a, b) => flat(a, b) + GAME.FLOOR_WEIGHT*Math.abs(a.y - b.y);
// the closest nodes a body can walk straight to
function entries(world, nav, p, climb){
  const best = [];
  nav.nodes.forEach((n, i) => { const d = away(p, n); if (best.length < GAME.LINK_TRIES || d < best[best.length - 1][1]){ let k = best.length; while (k > 0 && best[k - 1][1] > d) k--; best.splice(k, 0, [i, d]); if (best.length > GAME.LINK_TRIES) best.pop(); } });
  return {near:best, ok:best.filter(([i]) => world.walkable(p, nav.nodes[i], climb))};
}
// list of points from a to b (without a), or null when there is no way. If b itself can't be reached, the list ends at the
// waypoint nearest to it and has .partial = true.
export function findPath(world, nav, a, b, climb = false){
  if (world.walkable(a, b, climb && flat(a, b) < GAME.CLIMB_DIST)) return [copy(b)];
  const S = entries(world, nav, a, true), E = entries(world, nav, b, climb), partial = !E.ok.length;
  const start = S.ok.length ? S.ok : S.near.slice(0, 1), goal = new Map(partial ? E.near.slice(0, 1) : E.ok);
  if (!start.length || !goal.size) return null;
  const n = nav.nodes.length, cost = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), done = new Uint8Array(n), heap = [];
  const push = (k, i) => { let c = heap.push([k, i]) - 1; while (c){ const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length){ heap[0] = l; let c = 0; for (;;){ let m = c; for (const k of [2*c + 1, 2*c + 2]) if (k < heap.length && heap[k][0] < heap[m][0]) m = k; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return t[1]; };
  const reach = (i, c, f) => { if (c < cost[i]){ cost[i] = c; from[i] = f; push(c + dist3(nav.nodes[i], b), i); } };
  for (const [i, d] of start) reach(i, d, -1);
  let end = -1, best = Infinity;
  while (heap.length){
    if (heap[0][0] >= best) break;
    const u = pop(); if (done[u]) continue; done[u] = 1;
    if (goal.has(u) && cost[u] + goal.get(u) < best){ best = cost[u] + goal.get(u); end = u; }
    for (const [v, d] of nav.links[u]) reach(v, cost[u] + d, u);
  }
  if (end < 0) return null;
  const raw = partial ? [] : [copy(b)]; for (let i = end; i >= 0; i = from[i]) raw.unshift(copy(nav.nodes[i]));
  // cut corners: from each point go straight to the farthest later point that can be reached
  const out = []; let p = a, i = 0;
  while (i < raw.length){ let j = i; for (let k = i + 1, miss = 0; k < raw.length && k < i + GAME.LOOKAHEAD && miss < 3; k++) if (world.walkable(p, raw[k])) { j = k; miss = 0; } else miss++; out.push(raw[j]); p = raw[j]; i = j + 1; }
  out.partial = partial; return out;
}

// ---------- game ----------
// player passed to update(): {x, y, z, light, kneel} (light = flashlight on). update() returns what happened as [{type, ghost?, ...}]:
//   spotted, turnstop, lost, patrol, door, doorshut, caught, unfreeze, vulnerable, over, item, allfound, notyet (left without everything), won, newghost (count), battery (seconds left), batterylow, batteryempty, heard (goes to check a noise), peep (voice: 'f' | 'm'),
//   piano (tune), pianoend, pianostop (the light hit it), scare, scareturn, scarebang,
//   mystery (kind, ghost it hit), ringoff, blocked (the lucky charm stopped a catch)
// game.mystery = [{id, kind, x, y, z}], game.effects = {tea, bento} (seconds left: no stamina loss / no sprint; the caller moves the player), game.shield, game.ring = the ringing alarm clock
// game.battery = seconds of light left, game.batteries = [{x, y, z, floor}]. They stand on nav.spots.
// alwaysScare: the vision in the theatre comes every time (for trying it out)
// countdown: seconds to the next ghost (default GAME.COUNTDOWN_S). timeLeft is 0 once all ghosts are there.
// items: [{id, spots: [{x, y, z, …}, …]}]; one spot each is picked at random → game.items [{id, spot, found}]
export function createGame({world, nav, player, items = [], countdown = GAME.COUNTDOWN_S, alwaysScare = false, rng = Math.random}){
  const game = {status:'playing', lives:GAME.LIVES, time:0, timeLeft:countdown, immune:0, ghosts:[], bush:null, events:[], side:null, spare:0, spareWait:0, piano:null, scare:null, mystery:[], effects:{tea:0, bento:0}, shield:false, ring:null, battery:GAME.BATTERY_S, batteries:[], respawn:[],
    items:items.map(it => ({id:it.id, spot:it.spots[Math.floor(rng()*it.spots.length)], found:false}))};
  const cosHalf = Math.cos(GAME.SIGHT_CONE_DEG/2*DEG);
  let prev = copy(player), vel = {x:0, z:0};

  game.addGhost = pos => {
    const g = {pos:copy(pos), heading:rng()*Math.PI*2, state:'patrol', timer:0, speed:0, path:[], doors:[], hop:0, repath:0, visible:false, sawBush:false,
      lastSeen:null, lastDir:null, turnTo:0, turns:[], recent:[], still:0, look:0};
    game.ghosts.push(g); return g;
  };
  const emit = (type, g, o) => game.events.push({type, ghost:g ? game.ghosts.indexOf(g) : undefined, ...o});

  // can ghost g see the player right now?
  function looks(g, pl){
    if (g.state === 'frozen' || !world.inArea(pl.x, pl.y, pl.z)) return false;
    if (game.bush !== null && !g.sawBush) return false;
    const range = (pl.light ? GAME.SIGHT_LIGHT : GAME.SIGHT_DARK)*(pl.kneel ? GAME.KNEEL_SIGHT : 1), d = dist3(g.pos, pl), f = flat(g.pos, pl);
    if (d > range) return false;
    if (f > 0.01 && ((pl.x - g.pos.x)*Math.sin(g.heading) + (pl.z - g.pos.z)*Math.cos(g.heading))/f < cosHalf) return false;
    const eye = {x:g.pos.x, y:g.pos.y + GAME.EYE_GHOST, z:g.pos.z};
    return (pl.kneel ? GAME.EYE_KNEEL : GAME.EYE_PLAYER).some(h => world.sees(eye, {x:pl.x, y:pl.y + h, z:pl.z}));
  }
  const setState = (g, s, timer = 0) => { g.state = s; g.timer = timer; g.path = []; g.planned = null; g.repath = 0; g.turns = []; g.still = 0; g.look = 0; };
  const face = (g, a, dt) => { const d = wrap(a - g.heading), m = GAME.LOOK_TURN_RATE*dt; g.heading = wrap(g.heading + Math.max(-m, Math.min(m, d))); };
  function spot(g){ setState(g, 'scream', GAME.SCREAM_S); emit('spotted', g); }

  // walk along g.path; returns true when there is nothing left to walk (arrived, or stuck)
  function follow(g, speed, dt, climb){
    if (g.fast > 0) speed *= GAME.SNACK_FAST;
    while (g.path.length && flat(g.pos, g.path[0]) < (g.path.length > 1 ? GAME.ARRIVE : 0.15)) g.path.shift();
    if (!g.path.length) return true;
    const a = dirTo(g.pos, g.path[0]), door = world.doorAhead?.(g.pos, a, GAME.DOOR_REACH) ?? null;
    if (door !== null){ world.openDoor(door); g.doors.push(door); emit('door', g, {door}); }
    const s = Math.min(speed*dt, flat(g.pos, g.path[0])), x = g.pos.x, z = g.pos.z;
    world.move(g.pos, Math.sin(a)*s, Math.cos(a)*s, climb || g.hop > 0); g.hop -= dt;
    const left = flat(g.pos, g.path[0]);                                // stuck = not getting closer to the next point
    if (g.next !== g.path[0] || left < g.left - 0.05){ g.next = g.path[0]; g.left = left; g.still = 0; } else g.still += dt;
    g.speed = speed;
    if (g.still > GAME.STUCK_S){ g.still = 0; if (g.hop <= 0){ g.hop = GAME.HOP_S; return false; } g.path = []; return true; }   // caught on furniture: hop over it; still stuck: give up
    return false;
  }
  // random choice among nodes, but in another area than the other ghosts: away from where they are and where they are going
  function apart(nodes, g){
    const taken = game.ghosts.filter(o => o !== g).flatMap(o => o.goal && o.state === 'patrol' ? [o.pos, o.goal] : [o.pos]), room = n => Math.min(...taken.map(p => away(p, n)));
    const ok = taken.length ? nodes.filter(n => room(n) >= GAME.PATROL_SPREAD) : nodes;
    return ok.length ? ok[Math.floor(rng()*ok.length)] : nodes.reduce((a, b) => room(b) > room(a) ? b : a);   // no free area in reach: the least crowded place
  }
  // stroll to a random waypoint: indoors, not too near, not where it has just been; when searching, within `radius` of `centre`
  function stroll(g, centre, radius){
    const from = centre ?? g.pos, max = radius ?? GAME.PATROL_RADIUS, min = centre ? 2 : GAME.PATROL_MIN;
    const pick = nodes => nodes.filter(n => n.patrol !== false && away(from, n) < max && away(g.pos, n) > min);
    const all = pick(nav.nodes), fresh = all.filter(n => g.recent.every(r => away(r, n) > (centre ? 3 : GAME.PATROL_AVOID))), ok = fresh.length ? fresh : all.length ? all : nav.nodes;
    const n = centre ? ok[Math.floor(rng()*ok.length)] : apart(ok, g); g.goal = n;
    g.path = findPath(world, nav, g.pos, n) || [];
    g.recent.push(n); if (g.recent.length > GAME.PATROL_MEMORY) g.recent.shift();
  }
  // close the doors it opened once it is through (a chasing ghost leaves them open)
  function tidyDoors(g){
    if (!g.doors.length || g.state === 'chase' || g.state === 'turnstop') return;
    g.doors = g.doors.filter(id => { const d = world.doorDistance(id, g.pos); if (d < GAME.DOOR_CLOSE[0]) return true; if (d < GAME.DOOR_CLOSE[1]){ world.closeDoor(id); emit('doorshut', g, {door:id}); } return false; });
  }
  function turnStop(g, a){ g.state = 'turnstop'; g.timer = GAME.TURN_STOP_S; g.turnTo = a; g.turns = []; emit('turnstop', g); }

  // a noise at pos: the nearest ghost that is not after the player (or frozen) goes to look, and searches there
  function noise(pos){
    const free = game.ghosts.filter(g => ['patrol', 'search', 'check'].includes(g.state)); if (!free.length) return false;
    const g = free.reduce((a, b) => away(b.pos, pos) < away(a.pos, pos) ? b : a); setState(g, 'check'); g.lastSeen = copy(pos); g.lastDir = null; emit('heard', g); return true;
  }

  const think = {
    check(g, dt){
      if (g.visible) return spot(g);
      if (!g.planned){ g.planned = g.lastSeen; g.path = findPath(world, nav, g.pos, g.lastSeen) || []; }
      if (follow(g, GAME.NOISE_SPEED, dt)) setState(g, 'search', GAME.SEARCH_S);
      else face(g, dirTo(g.pos, g.path[0]), dt*2);
    },
    patrol(g, dt){
      if (g.visible) return spot(g);
      if (follow(g, GAME.PATROL_SPEED, dt)) stroll(g);
      else face(g, dirTo(g.pos, g.path[0]), dt);
    },
    scream(g, dt){
      face(g, dirTo(g.pos, g.lastSeen), dt*3);
      if ((g.timer -= dt) <= 0) setState(g, 'chase');
    },
    chase(g, dt){
      const goal = g.lastSeen;
      if (!g.visible && flat(g.pos, goal) < GAME.ARRIVE){                 // reached the last place it saw the player: look where they were heading
        const a = g.lastDir ?? g.heading; g.lastDir = null;
        if (Math.abs(wrap(a - g.heading)) > GAME.TURN_STOP_DEG*DEG) return turnStop(g, a);
        if (Math.abs(wrap(a - g.heading)) > 0.01){ g.heading = a; return; }
        setState(g, 'search', GAME.SEARCH_S); emit('lost', g); return;
      }
      if ((g.repath -= dt) <= 0 || (!g.path.length && !g.noWay)){
        g.repath = GAME.REPATH_S;
        // keep the route while the goal stays put (planning again from a corner could send it back to the corner it has just passed)
        if (world.walkable(g.pos, goal, flat(g.pos, goal) < GAME.CLIMB_DIST)) g.path = [copy(goal)], g.noWay = false;
        else if (!g.path.length || !g.planned || away(g.planned, goal) > GAME.REPLAN_DIST){ g.path = findPath(world, nav, g.pos, goal, true) || []; g.noWay = !g.path.length || g.path.partial; g.planned = copy(goal); }
        if (g.path.length && g.path.partial && !g.visible && flat(g.pos, g.path.at(-1)) < GAME.ARRIVE) g.path = [];
        if (!g.path.length){ if (!g.visible){ g.lastSeen = copy(g.pos); g.lastDir = null; } return; }   // can't get any closer
      }
      if (!g.path.length) return;
      if (g.path.length === 1 && !g.path.partial && away(g.path[0], goal) < GAME.REPLAN_DIST) g.path[0] = copy(goal);   // straight at the player between path updates
      const next = g.path[0], a = dirTo(g.pos, next);
      if (flat(g.pos, next) > GAME.ARRIVE){                              // how far has it turned within the last moment?
        g.turns = g.turns.filter(t => game.time - t.at <= GAME.TURN_WINDOW_S);
        if (g.turns.some(t => Math.abs(wrap(a - t.a)) > GAME.TURN_STOP_DEG*DEG)) return turnStop(g, a);
        g.turns.push({at:game.time, a}); g.heading = a;
      }
      if (follow(g, GAME.CHASE_SPEED, dt, flat(g.pos, goal) < GAME.CLIMB_DIST) && !g.visible && flat(g.pos, goal) >= GAME.ARRIVE && !g.path.length){
        g.lastSeen = copy(g.pos); }                                       // stuck on the way: give up here
    },
    turnstop(g, dt){
      if (g.visible) g.turnTo = dirTo(g.pos, g.lastSeen);
      face(g, g.turnTo, dt);
      if ((g.timer -= dt) <= 0){ g.heading = g.turnTo; setState(g, 'chase'); }
    },
    search(g, dt){
      if (g.visible) return spot(g);
      if ((g.timer -= dt) <= 0){ setState(g, 'patrol'); emit('patrol', g); return; }
      if (g.look > 0){ g.look -= dt; g.heading = wrap(g.heading + GAME.LOOK_TURN_RATE*0.5*dt*g.lookSide); return; }
      if (follow(g, GAME.PATROL_SPEED, dt)){ g.look = GAME.SEARCH_LOOK_S; g.lookSide = rng() < 0.5 ? -1 : 1; stroll(g, g.lastSeen || g.pos, GAME.SEARCH_RADIUS); }
      else face(g, dirTo(g.pos, g.path[0]), dt);
    },
    frozen(g, dt){
      if ((g.timer -= dt) <= 0){ g.lastSeen = copy(g.pos); setState(g, 'search', GAME.SEARCH_S); emit('unfreeze', g); }
    },
  };

  // is a place on some furniture still free? Nothing shares a place with something else.
  const vacant = s => [...game.items.map(i => i.spot), ...game.batteries, ...game.mystery].every(o => dist3(o, s) >= GAME.SPOT_GAP);
  // one mystery item of each kind at a random free place, well apart
  function placeMystery(){
    for (const kind of MYSTERY){
      const ok = nav.spots.filter(vacant), room = s => Math.min(Infinity, ...game.mystery.map(m => away(m, s))), good = ok.filter(s => room(s) >= GAME.MYSTERY_GAP), list = good.length ? good : ok;
      if (list.length) game.mystery.push({...list[Math.floor(rng()*list.length)], id:'mystery-' + kind, kind});
    }
  }
  const nearestGhost = (pl, list) => list.reduce((a, b) => !a || away(b.pos, pl) < away(a.pos, pl) ? b : a, null);
  // used at once, for better or worse
  function use(m, pl){
    game.mystery = game.mystery.filter(o => o !== m); let g = null;
    if (m.kind === 'tea') game.effects.tea = GAME.TEA_S;
    if (m.kind === 'bento') game.effects.bento = GAME.BENTO_S;
    if (m.kind === 'charm') game.shield = true;
    if (m.kind === 'green'){ const awake = game.ghosts.filter(o => o.state !== 'frozen'); g = nearestGhost(pl, awake.length ? awake : game.ghosts); if (g){ setState(g, 'frozen', GAME.SNACK_FREEZE_S); g.visible = false; } }
    if (m.kind === 'yellow'){ g = nearestGhost(pl, game.ghosts); if (g) g.fast = GAME.SNACK_FAST_S; }
    if (m.kind === 'clock') game.ring = {x:m.x, y:m.y, z:m.z, rot:m.rot, t:GAME.CLOCK_RING_S, heard:false};
    emit('mystery', g, {kind:m.kind});
  }
  function effects(dt){
    for (const k in game.effects) game.effects[k] = Math.max(0, game.effects[k] - dt);
    for (const g of game.ghosts) g.fast = Math.max(0, (g.fast ?? 0) - dt);
    if (game.ring){ if (!game.ring.heard) game.ring.heard = noise({...game.ring, y:floorUnder(game.ring)}); if ((game.ring.t -= dt) <= 0){ game.ring = null; emit('ringoff'); } }
  }
  // the floor below something on a table: the height of the nearest waypoint under it
  const floorUnder = p => nav.nodes.reduce((a, n) => n.y <= p.y + 0.1 && (!a || dist3(n, p) < dist3(a, p)) ? n : a, null)?.y ?? p.y;
  // a new battery: on one of the floors that have the fewest, far from the player and out of their sight
  let made = 0;
  function placeBattery(pl){
    const eyes = [GAME.EYE_PLAYER[0], GAME.EYE_PLAYER[0] + 1].map(h => ({x:pl.x, y:pl.y + h, z:pl.z}));
    const all = nav.spots, on = f => game.batteries.filter(b => b.floor === f).length, least = Math.min(...all.map(s => on(s.floor)));
    const ok = all.filter(n => on(n.floor) === least && dist3(n, pl) >= GAME.BATTERY_MIN_DIST && vacant(n));
    for (let k = 0; k < 40 && ok.length; k++){
      const n = ok[Math.floor(rng()*ok.length)];
      if (!eyes.some(e => world.sees(e, {x:n.x, y:n.y + 0.2, z:n.z}))){ game.batteries.push({...n, id:'battery' + ++made}); return true; }
    }
    return false;
  }
  function power(dt, pl){
    if (game.spare > 0 && (game.spare = Math.max(0, game.spare - dt)) === 0) emit('spareoff');
    else if (game.spare === 0 && game.spareWait > 0) game.spareWait = Math.max(0, game.spareWait - dt);
    if (pl.light && game.battery > 0){
      const low = GAME.BATTERY_LOW*GAME.BATTERY_S, was = game.battery; game.battery = Math.max(0, was - dt);
      if (was > low && game.battery <= low) emit('batterylow');
      if (game.battery <= 0) emit('batteryempty');
    }
    game.respawn = game.respawn.map(t => t - dt).filter(t => t > 0 || !placeBattery(pl));   // no good place right now: try again next time
  }
  // The item or battery the player can pick up now: close enough, roughly in view, no wall between. The one nearest the screen centre
  // wins; a battery the full flashlight can't take ({full: true}) comes last.
  function target(pl){
    const full = game.battery >= GAME.BATTERY_FULL*GAME.BATTERY_S, eye = {x:pl.x, y:pl.y + GAME.EYE_PLAYER[0], z:pl.z}; let best = null;
    const look = (kind, id, p, full) => {
      const d = flat(pl, p); if (d > GAME.PICK_DIST || Math.abs(pl.y - p.y) > GAME.PICK_DY) return;
      const side = d < GAME.PICK_CLOSE || pl.look == null ? 0 : Math.abs(wrap(dirTo(pl, p) - pl.look)); if (side > GAME.PICK_ANGLE_DEG*DEG) return;
      const angle = pl.view ? offCentre(pl.view, p) : side;
      if (best && (full - best.full || angle - best.angle || d - best.d) >= 0) return;
      if (world.reaches(eye, {x:p.x, y:p.y + 0.15, z:p.z})) best = {kind, id, full, angle, d};
    };
    for (const it of game.items) if (!it.found) look('item', it.id, it.spot, false);
    for (const b of game.batteries) look('battery', b.id, b, full);
    for (const m of game.mystery) look('mystery', m.id, m, false);
    return best;
  }
  game.target = target;
  function pickUp(pl){
    const at = target(pl); if (!at || at.id !== pl.pick || at.full) return;                 // checked again here: the client only says what it wants
    if (at.kind === 'battery'){
      game.batteries = game.batteries.filter(b => b.id !== at.id); game.battery = Math.min(GAME.BATTERY_S, game.battery + GAME.BATTERY_ADD_S); game.respawn.push(GAME.BATTERY_RESPAWN_S); emit('battery', null, {left:game.battery});
    } else if (at.kind === 'mystery'){
      use(game.mystery.find(m => m.id === at.id), pl);
    } else {
      game.items.find(i => i.id === at.id).found = true; emit('item', null, {id:at.id});
      if (game.items.every(i => i.found)) emit('allfound');
    }
  }
  // the exit. Winning = walking out through the exit doorway (from inside to outside) with everything.
  function goals(pl){
    const side = world.exitSide?.(pl.x, pl.y, pl.z) ?? null, left = game.side === 'in' && side === 'out'; game.side = side;
    if (left && game.items.length){ if (game.items.every(i => i.found)){ game.status = 'won'; emit('won'); } else emit('notyet', null, {missing:game.items.filter(i => !i.found).length}); }
  }
  // someone in the other sex's restroom: a scream, once per restroom
  const peeped = new Set();
  function restrooms(pl){
    const r = pl.sex ? world.restroomAt?.(pl.x, pl.y, pl.z) : null; if (!r || r.sex === pl.sex || peeped.has(r.id)) return;
    peeped.add(r.id); emit('peep', null, {voice:r.sex}); noise(pl);
  }
  // the piano starts when the player walks in, and stops when the light hits it. game.piano = {tune, t (seconds since it started)} while it plays
  let atPiano = false, pianoWait = 0;
  function piano(dt, pl){
    const now = !!world.pianoRoom?.(pl.x, pl.y, pl.z), came = now && !atPiano; atPiano = now; pianoWait = Math.max(0, pianoWait - dt);
    if (came && !game.piano && pianoWait === 0){ game.piano = {tune:Math.floor(rng()*PIANO_TUNES.length), t:0}; pianoWait = GAME.PIANO_EVERY_S; emit('piano', null, {tune:game.piano.tune}); return; }
    if (!game.piano) return;
    game.piano.t += dt; const p = world.piano;
    if (game.piano.t >= tuneLength(game.piano.tune)){ game.piano = null; emit('pianoend'); }
    else if (pl.light && game.piano.t >= GAME.PIANO_MIN_S && dist3(pl, p) < GAME.PIANO_LIGHT_M && pl.look != null && Math.abs(wrap(dirTo(pl, p) - pl.look)) < GAME.PIANO_LIGHT_DEG*DEG && world.sees({x:pl.x, y:pl.y + GAME.EYE_PLAYER[0], z:pl.z}, p)){ game.piano = null; emit('pianostop'); }
  }
  // the vision in the theatre. game.scare = {t (seconds since the light went on, < 0: waiting to be looked at), heading (its back is to the player)}.
  // It is not in game.ghosts: it can't see, catch or move.
  let inTheatre = false, scared = false;
  function theatre(dt, pl){
    const now = !!world.theatre?.(pl.x, pl.y, pl.z), came = now && !inTheatre; inTheatre = now;
    if (came && !game.scare && (alwaysScare || (!scared && rng() < GAME.SCARE_CHANCE))) game.scare = {t:-1};
    const s = game.scare, at = world.stage; if (!s) return;
    if (s.t < 0){
      if (!now || (pl.look != null && Math.abs(wrap(dirTo(pl, at) - pl.look)) > GAME.SCARE_VIEW_DEG*DEG) || !world.sees({x:pl.x, y:pl.y + GAME.EYE_PLAYER[0], z:pl.z}, {x:at.x, y:at.y + 1.5, z:at.z})) return;
      s.t = 0; s.heading = dirTo(pl, at); scared = true; emit('scare'); return;
    }
    const was = s.t; s.t += dt;
    if (was < GAME.SCARE_BACK_S && s.t >= GAME.SCARE_BACK_S) emit('scareturn');
    if (s.t >= GAME.SCARE_BACK_S + GAME.SCARE_TURN_S + GAME.SCARE_STARE_S){ game.scare = null; emit('scarebang'); }
  }
  // where a new ghost appears: indoors, on another floor, far away, and not next to another ghost
  function spawnSpot(pl){
    const far = nav.nodes.filter(n => n.patrol !== false && Math.abs(n.y - pl.y) >= GAME.SPAWN_FLOOR_GAP), ok = far.filter(n => flat(n, pl) >= GAME.SPAWN_MIN_DIST);
    if (ok.length) return apart(ok, null);
    return (far.length ? far : nav.nodes).reduce((a, b) => flat(b, pl) > flat(a, pl) ? b : a);
  }
  if (nav.spots?.length) placeMystery();
  if (nav.spots?.length) for (let i = 0; i < GAME.BATTERY_COUNT; i++) if (!placeBattery(player)) game.respawn.push(1);
  function tick(dt, pl){
    power(dt, pl); pl.light = (pl.light && game.battery > 0) || game.spare > 0;
    game.time += dt;
    if (game.timeLeft > 0 && (game.timeLeft -= dt) <= 0){
      if (game.ghosts.length < GAME.MAX_GHOSTS) emit('newghost', game.addGhost(spawnSpot(pl)), {count:game.ghosts.length});
      game.timeLeft = game.ghosts.length < GAME.MAX_GHOSTS ? game.timeLeft + countdown : 0;
    }
    vel = {x:(pl.x - prev.x)/dt, z:(pl.z - prev.z)/dt}; prev = copy(pl);
    if (game.immune > 0 && (game.immune -= dt) <= 0){ game.immune = 0; emit('vulnerable'); }
    goals(pl); if (game.status !== 'playing') return;
    restrooms(pl); piano(dt, pl); theatre(dt, pl); effects(dt);
    const bush = world.bushAt(pl.x, pl.y, pl.z);
    if (bush !== game.bush){ game.bush = bush; for (const g of game.ghosts) g.sawBush = bush !== null && g.visible; }   // seen going in: this bush won't help
    for (const g of game.ghosts){
      g.speed = 0; g.visible = looks(g, pl);
      if (g.visible){ g.lastSeen = copy(pl); if (Math.hypot(vel.x, vel.z) > 0.5) g.lastDir = Math.atan2(vel.x, vel.z); }
      think[g.state](g, dt); tidyDoors(g);
      if (g.state === 'frozen' || game.immune > 0 || (bush !== null && !g.sawBush) || !world.inArea(pl.x, pl.y, pl.z)) continue;
      if (flat(g.pos, pl) <= GAME.CATCH_DIST && Math.abs(g.pos.y - pl.y) <= GAME.CATCH_DY
        && world.sees({x:g.pos.x, y:g.pos.y + GAME.EYE_GHOST, z:g.pos.z}, {x:pl.x, y:pl.y + GAME.EYE_PLAYER[0], z:pl.z})){
        game.immune = GAME.FREEZE_S + GAME.IMMUNE_AFTER_FREEZE_S; g.visible = false; setState(g, 'frozen', GAME.FREEZE_S);
        if (game.shield){ game.shield = false; emit('blocked', g); continue; }                 // the lucky charm
        game.lives--; emit('caught', g, {lives:game.lives});
        if (game.lives <= 0){ game.status = 'over'; emit('over'); return; }
      }
    }
  }
  game.update = (dt, pl) => {
    game.events = [];
    const n = Math.max(1, Math.ceil(dt/GAME.MAX_STEP_S - 1e-6)), a = copy(prev);
    if (dt > 0) for (let i = 1; i <= n && game.status === 'playing'; i++){
      const k = i/n; tick(dt/n, {x:a.x + (pl.x - a.x)*k, y:a.y + (pl.y - a.y)*k, z:a.z + (pl.z - a.z)*k, light:pl.light, kneel:pl.kneel, sex:pl.sex, look:pl.look});
    }
    if (pl.pick != null && game.status === 'playing') pickUp(pl);
    if (pl.spark && game.status === 'playing' && game.battery <= 0 && game.spare === 0 && game.spareWait === 0){ game.spare = GAME.SPARE_S; game.spareWait = GAME.SPARE_WAIT_S; emit('spare'); }
    return game.events;
  };
  return game;
}
