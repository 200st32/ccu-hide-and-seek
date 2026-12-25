// Ghost mode: the ghost's brain and the game rules (see docs/GAMEPLAY.md). No Three.js, no DOM, no globals, so the same file
// can run on the multiplayer server. The caller passes in a `world` that answers questions about the building:
//   inArea(x, y, z)            may the ghost be here? (also: does it care about a player who is here?)
//   sees(a, b)                 is the straight line between two points free of walls?
//   bushAt(x, y, z)            id of the bush covering this spot, or null
//   move(p, dx, dz, climb)     move body p with collision, following the floor (climb: may also get onto counters, planters …)
//   walkable(a, b, climb)      can a body walk straight from a to b?
// Positions are {x, y, z} (y = feet), metres and seconds; heading 0 = +z, like the player.

export const GAME = {
  LIVES: 3,
  // ghost movement
  PATROL_SPEED: 3, CHASE_SPEED: 8.25,          // m/s (player: jog 4.5, sprint 7.5)
  TURN_STOP_DEG: 60, TURN_STOP_S: 1,           // in a chase, a sharper turn than this stops it for this long
  TURN_WINDOW_S: 0.35,                         // "a turn" = change of direction within this time (dodging beside it counts too)
  LOOK_TURN_RATE: 4,                           // rad/s, how fast it turns its head / body when not running
  // sight
  SIGHT_CONE_DEG: 110, SIGHT_LIGHT: 25, SIGHT_DARK: 12,   // full cone angle; range with the player's flashlight on / off
  EYE_GHOST: 1.7, EYE_PLAYER: [1.5, 0.8],      // heights: ghost eye; points on the player it can see (head, waist)
  // reactions
  SCREAM_S: 0.5, SEARCH_S: 8, SEARCH_RADIUS: 14, SEARCH_LOOK_S: 1.2,   // pause to look around at each search point
  PATROL_MEMORY: 6,                            // don't go back to the last few patrol points
  // catching
  CATCH_DIST: 1.2, CATCH_DY: 1.6, FREEZE_S: 5, IMMUNE_AFTER_FREEZE_S: 2,
  // path following
  REPATH_S: 0.2, ARRIVE: 0.5, STUCK_S: 0.8, CLIMB_DIST: 4, LINK_TRIES: 8,
  MAX_STEP_S: 1/60,                            // long frames are cut into steps of at most this
};

const DEG = Math.PI/180;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const flat = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
const dirTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const copy = p => ({x:p.x, y:p.y, z:p.z});
const dist3 = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

// ---------- waypoint graph ----------
// nodes: [{x, y, z}]; two nodes are linked when they are close and a body can walk straight between them
export function buildNav(world, nodes, maxLink){
  const links = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++){
    const d = dist3(nodes[i], nodes[j]);
    if (d <= maxLink && world.walkable(nodes[i], nodes[j]) && world.walkable(nodes[j], nodes[i])){ links[i].push([j, d]); links[j].push([i, d]); }
  }
  return {nodes, links};
}
// the closest nodes a body can walk straight to (or from)
function entries(world, nav, p, climb){
  const near = nav.nodes.map((n, i) => [i, dist3(p, n)]).sort((a, b) => a[1] - b[1]).slice(0, GAME.LINK_TRIES);
  return near.filter(([i]) => world.walkable(p, nav.nodes[i], climb));
}
// list of points from a to b (without a), or null when there is no way
export function findPath(world, nav, a, b, climb = false){
  if (world.walkable(a, b, climb && flat(a, b) < GAME.CLIMB_DIST)) return [copy(b)];
  const start = entries(world, nav, a, true), goal = new Map(entries(world, nav, b, climb));
  if (!start.length || !goal.size) return null;
  const cost = new Map(), from = new Map(), done = new Set();
  for (const [i, d] of start){ cost.set(i, d); from.set(i, -1); }
  let end = -1, best = Infinity;
  for (;;){
    let u = -1, cu = Infinity;
    for (const [i, c] of cost) if (!done.has(i) && c < cu){ u = i; cu = c; }
    if (u < 0 || cu >= best) break;
    done.add(u);
    if (goal.has(u) && cu + goal.get(u) < best){ best = cu + goal.get(u); end = u; }
    for (const [v, d] of nav.links[u]) if (cu + d < (cost.get(v) ?? Infinity)){ cost.set(v, cu + d); from.set(v, u); }
  }
  if (end < 0) return null;
  const raw = [copy(b)]; for (let i = end; i >= 0; i = from.get(i)) raw.unshift(copy(nav.nodes[i]));
  // cut corners: from each point go straight to the farthest later point that can be reached
  const out = []; let p = a, i = 0;
  while (i < raw.length){ let j = raw.length - 1; while (j > i && !world.walkable(p, raw[j])) j--; out.push(raw[j]); p = raw[j]; i = j + 1; }
  return out;
}

// ---------- game ----------
// player passed to update(): {x, y, z, light} (light = flashlight on). update() returns what happened as [{type, ghost?, ...}]:
//   spotted, turnstop, lost, search, patrol, caught, unfreeze, vulnerable, over
export function createGame({world, nav, player, rng = Math.random}){
  const game = {status:'playing', lives:GAME.LIVES, time:0, immune:0, ghosts:[], bush:null, events:[]};
  const cosHalf = Math.cos(GAME.SIGHT_CONE_DEG/2*DEG);
  let prev = copy(player), vel = {x:0, z:0};

  game.addGhost = pos => {
    const g = {pos:copy(pos), heading:rng()*Math.PI*2, state:'patrol', timer:0, speed:0, path:[], repath:0, visible:false, sawBush:false,
      lastSeen:null, lastDir:null, turnTo:0, turns:[], recent:[], still:0, look:0};
    game.ghosts.push(g); return g;
  };
  const emit = (type, g, o) => game.events.push({type, ghost:g ? game.ghosts.indexOf(g) : undefined, ...o});

  // can ghost g see the player right now?
  function looks(g, pl){
    if (g.state === 'frozen' || !world.inArea(pl.x, pl.y, pl.z)) return false;
    if (game.bush !== null && !g.sawBush) return false;
    const range = pl.light ? GAME.SIGHT_LIGHT : GAME.SIGHT_DARK, d = dist3(g.pos, pl), f = flat(g.pos, pl);
    if (d > range) return false;
    if (f > 0.01 && ((pl.x - g.pos.x)*Math.sin(g.heading) + (pl.z - g.pos.z)*Math.cos(g.heading))/f < cosHalf) return false;
    const eye = {x:g.pos.x, y:g.pos.y + GAME.EYE_GHOST, z:g.pos.z};
    return GAME.EYE_PLAYER.some(h => world.sees(eye, {x:pl.x, y:pl.y + h, z:pl.z}));
  }
  const setState = (g, s, timer = 0) => { g.state = s; g.timer = timer; g.path = []; g.repath = 0; g.turns = []; g.still = 0; g.look = 0; };
  const face = (g, a, dt) => { const d = wrap(a - g.heading), m = GAME.LOOK_TURN_RATE*dt; g.heading = wrap(g.heading + Math.max(-m, Math.min(m, d))); };
  function spot(g){ setState(g, 'scream', GAME.SCREAM_S); emit('spotted', g); }

  // walk along g.path; returns true when there is nothing left to walk (arrived, or stuck)
  function follow(g, speed, dt, climb){
    while (g.path.length && flat(g.pos, g.path[0]) < (g.path.length > 1 ? GAME.ARRIVE : 0.15)) g.path.shift();
    if (!g.path.length) return true;
    const a = dirTo(g.pos, g.path[0]), s = Math.min(speed*dt, flat(g.pos, g.path[0])), x = g.pos.x, z = g.pos.z;
    world.move(g.pos, Math.sin(a)*s, Math.cos(a)*s, climb);
    if (Math.hypot(g.pos.x - x, g.pos.z - z) < s*0.2) g.still += dt; else g.still = 0;
    g.speed = speed;
    if (g.still > GAME.STUCK_S){ g.still = 0; g.path = []; return true; }
    return false;
  }
  // stroll to a random waypoint (within `radius` of `centre`, if given)
  function stroll(g, centre, radius){
    const ok = nav.nodes.map((n, i) => i).filter(i => !g.recent.includes(i) && dist3(nav.nodes[i], g.pos) > 2 && (!centre || dist3(nav.nodes[i], centre) < radius));
    if (!ok.length){ g.recent = []; return; }
    const i = ok[Math.floor(rng()*ok.length)];
    g.path = findPath(world, nav, g.pos, nav.nodes[i]) || [];
    g.recent.push(i); if (g.recent.length > GAME.PATROL_MEMORY) g.recent.shift();
  }
  function turnStop(g, a){ g.state = 'turnstop'; g.timer = GAME.TURN_STOP_S; g.turnTo = a; g.turns = []; emit('turnstop', g); }

  const think = {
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
      if ((g.repath -= dt) <= 0 || !g.path.length){
        g.repath = GAME.REPATH_S; const p = findPath(world, nav, g.pos, goal, true);
        if (p) g.path = p; else if (!g.path.length){ if ((g.still += dt) > GAME.STUCK_S){ g.lastSeen = copy(g.pos); g.lastDir = null; } return; }
      }
      if (g.path.length === 1) g.path[0] = copy(goal);                   // straight at the player between path updates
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

  function tick(dt, pl){
    game.time += dt;
    vel = {x:(pl.x - prev.x)/dt, z:(pl.z - prev.z)/dt}; prev = copy(pl);
    if (game.immune > 0 && (game.immune -= dt) <= 0){ game.immune = 0; emit('vulnerable'); }
    const bush = world.bushAt(pl.x, pl.y, pl.z);
    if (bush !== game.bush){ game.bush = bush; for (const g of game.ghosts) g.sawBush = bush !== null && g.visible; }   // seen going in: this bush won't help
    for (const g of game.ghosts){
      g.speed = 0; g.visible = looks(g, pl);
      if (g.visible){ g.lastSeen = copy(pl); if (Math.hypot(vel.x, vel.z) > 0.5) g.lastDir = Math.atan2(vel.x, vel.z); }
      think[g.state](g, dt);
      if (g.state === 'frozen' || game.immune > 0 || (bush !== null && !g.sawBush) || !world.inArea(pl.x, pl.y, pl.z)) continue;
      if (flat(g.pos, pl) <= GAME.CATCH_DIST && Math.abs(g.pos.y - pl.y) <= GAME.CATCH_DY
        && world.sees({x:g.pos.x, y:g.pos.y + GAME.EYE_GHOST, z:g.pos.z}, {x:pl.x, y:pl.y + GAME.EYE_PLAYER[0], z:pl.z})){
        game.lives--; game.immune = GAME.FREEZE_S + GAME.IMMUNE_AFTER_FREEZE_S; g.visible = false;
        setState(g, 'frozen', GAME.FREEZE_S); emit('caught', g, {lives:game.lives});
        if (game.lives <= 0){ game.status = 'over'; emit('over'); return; }
      }
    }
  }
  game.update = (dt, pl) => {
    game.events = [];
    const n = Math.max(1, Math.ceil(dt/GAME.MAX_STEP_S - 1e-6)), a = copy(prev);
    if (dt > 0) for (let i = 1; i <= n && game.status === 'playing'; i++){
      const k = i/n; tick(dt/n, {x:a.x + (pl.x - a.x)*k, y:a.y + (pl.y - a.y)*k, z:a.z + (pl.z - a.z)*k, light:pl.light});
    }
    return game.events;
  };
  return game;
}
