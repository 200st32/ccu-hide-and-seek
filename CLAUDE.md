# CCU Hide & Seek (中正大學 躲貓貓)

A multiplayer 3D hide-and-seek game set on the 國立中正大學 (National Chung Cheng University) campus.
Owner: Kai. Read `docs/DESIGN.md` for the full game design.

## Current state (prototype, step 1 done)
- `web/index.html` — single-file browser game: Three.js 0.170 (ES module from jsdelivr CDN), **WebGL** renderer.
  Open it through any static server (e.g. `python3 -m http.server` from `web/`) — not via `file://`.
  - Third-person character (box-built humanoid), WASD/arrows, Shift sprint (stamina bar), Space jump
    (crouch → rise → fall → landing squash animation), mouse-look with pointer lock + edge-turn fallback, scroll zoom,
    touch joystick on mobile.
  - Real-world scale: **1 unit = 1 m**, person 1.75 m, storey 3.6 m, jog 4.5 m/s, sprint 7.5 m/s, jump ~0.9 m.
  - Campus built from OpenStreetMap data (embedded as `const DATA = {...}` in the page):
    24 buildings extruded from real footprints × `building:levels`, 122 roads/paths as ribbons, 寧靜湖 + stream
    (water blocks movement; roads crossing water act as bridges), grass/wood/track/pitch/parking areas,
    OSM tree rows, scattered trees, bushes (no collider → future hiding spots), parked cars (solid), 校門 at the south end of 中正大道.
  - Collision: point-in-polygon push-out for buildings, circle colliders (trees, cars, gate), water slide-back.
  - Camera raycasts against buildings so it never clips into walls.
  - HUD: location name, minimap drawn from the same data, OSM attribution (required by ODbL — keep it).
- `data/map.osm` — OSM export (core campus only, ~700 × 930 m). `data/campus.json` — converted output.
- `tools/convert_osm.py` — map.osm → campus.json (local metric projection centred on the export bounds; x = east, z = south).

## Decisions already made
- Browser game; third-person camera; low-poly art style; UI is bilingual (中文 + English).
- Multiplayer: authoritative **Node.js + Colyseus** server, room codes, ≥4 players; server decides positions/catches and
  only sends each client what it may see (anti-cheat).
- Physics stays on CPU (own collision now, **Rapier** WASM later for interiors/stairs). No GPU physics.
- Rendering: switch to Three.js `WebGPURenderer` (WebGL2 fallback) only when the scene gets heavy (e.g. Minecraft import).
  `sac.html` already supports it behind `?gpu`.
- Don't copy Google Street View images or Minecraft/Mojang textures into the game.

## Step 2 done: 活動中心 as the play area — `web/sac.html`
Scoped down to **one building**, built from Kai's photos in `student_activity_center/` (incl. `inside_image/2F_layout.jpeg`,
the official floor map) + Kai's description. Standalone page (index.html links to it); same controls/character as index.html.
- Layout follows Kai's `student_activity_center/drawn_layout.png` (plan view; x = east, z = south, lake 寧靜湖 to the south,
  中正大道 景觀大橋 crossing the lake to the east at street level = 3F). Floors `L = [0,4,8,12,16]`, 4 m storeys.
  - Main entrance = a block sticking out at the NE corner (3F, street level, face looking NE). Inside: 3F hall → straight stair
    (12 m wide) down to a half-round 2F landing → fan flight down to the 1F plaza. The 3F floor's SW strip is the bridge in front
    of the entrance (over the landing), from the 麗文 side door / 3F north gallery (NW) to the 健康中心 door (SE).
    Code uses an entrance frame: `UV(u, v)`, u along the entrance face, v inward. 2F passage from the north gallery to the landing
    (solid underneath: no 1F path on the cafeteria side of the stair).
  - Red-arrow path: 1F walkway between the grand stair and the east block (z MPZ..EZ). 熱音社 + 打擊樂社 (1F of the east block,
    under 健康中心) open onto it; it continues into the 1F hallway under the entrance hall/stairs, which leads to 小吃街.
  - East block (1F–3F): 1F music clubs (+ a club opening west), 3F 健康中心 + 學生諮商中心.
    Walkways outside the east block: 3F along its north + west faces (entrance bridge ↔ lake-side 3F walkway), 2F along its
    west face (↔ lake-side 2F walkway); a 2F link deck (the fan's south-east slice, over the red-arrow
    path) joins it to the grand stair's 2F landing.
  - West block (1F–4F, x −76..−28, scaled from the drawing): 演藝廳 sticks out north (z −39.5..−15), built from Kai's photos + the
    official stage plan / seat chart in `student_activity_center/演藝廳/`: back-stage extension (儲藏室, 貨梯, outside door `BS_DOOR` via
    a ramp) | stage 13.6 m behind the 12.7 m proscenium at `SX` (red main curtain, black legs + backdrop, lectern, light bars) |
    curved apron 5.7 m with side steps | 1F front cross-aisle (double doors to corridor 1 and outside, `THEATRE_DOOR1`) | 14 raked
    rows of real seats (blocks 8 | 12 | 8, north block's first rows shorter) | 2F rear cross-aisle (door to corridor 1, `THEATRE_DOOR2`)
    under the balcony + control room | balcony: 5 rows entered at the back from the 3F side hall through a double door with vertical
    演藝廳 plaques (`signV`, `doubleDoor`). Wood-panel walls (`woodP` canvas texture), white ceiling with downlights, side screens. Then a corridor along the theatre wall + a band of rooms, the open-air slot (2F west gallery high
    end → ground outside the west face, nothing above it), another band of rooms + corridor, and the south row: club |
    indoor stair 1F–4F (square, switchback) | club | restaurant (1F–2F, half-round glass bay facing the lake).
    The slot is open to the sky: 1F path on its north part, slope (2F → outside) on its south part. 1F rooms there are offices; others clubs.
  - Stairs built by `switchback()` (two straight flights per storey + turn landing): the "circle stair" 1F–4F at the west end of
    the atrium (6.4 m wide, half-round turn, stone walls instead of railings) and the square indoor stair on the south face.
    The square stair goes up to the roof: a small brick stair house (door north) opens onto a rooftop plaza over the
    west block's south rooms (low 1.1 m wall around it, planters + benches). HUD shows `RF` there.
  - One diagonal 3F bridge (green in the drawing) from the north gallery to
    the south-west corner. South side has no rooms: open 2F/3F walkways facing the lake. 1F north = 小吃街.
- Additions after Kai's review: 美妝小舖 Cosmetics (west, 11 m) + 郵局 Post Office (east, 22 m) on 1F facing the path beside the slope (`SHOP_X`, glass fronts,
  mailboxes on the path; 學務處 / 課外活動組 moved west and still open onto corridor 1); bike shelter (`BIKE`) along the east face
  at street level, left of the main doors as you face them: round stone pillars, flat roof, precast edge beam with a notched top,
  instanced bikes (one low collider per run of bikes, cam:false).
- Doors (`DOORS`, `addDoor`): every non-glass room door and stairwell door has a hinged wooden leaf (instanced), closed at start.
  Near one, a 開門/關門 button appears; E or tap toggles it. Closed = thin collider (`c.off` switches colliders off when open,
  checked by groundAt/ceilingAt/pushOut/solidAt). `?test` and `?doors=open` start with every door open.
- Store details are instanced props: `prop(kind, x, y, z, sx, sy, sz, colour, rotY, tile, tilt, glow)`, kinds box/cyl/cup/tri/ball/rod,
  no colliders/shadows. `tile` = packaging label from a procedural canvas atlas (`tile()` / `TL.<name>()`: snack bags, noodle cups,
  drink labels, bento, rice balls, skincare boxes, palettes, sheet masks, notebooks, laptop screens …; made-up brands only), offset per
  instance in the shader (WebGL only; `?gpu` shows plain colours). One InstancedMesh per (kind, 16 m cell, floor); `cullProps()` hides
  cells beyond `PROP_FAR` (34 m) or > 7 m above/below the camera. Club furniture (CC0 Poly Haven table + chairs, `FURN`) uses the same
  cells and casts no shadows (the 3.3k-tri chair was 2 M tris/frame before culling).
  - FamilyMart (from Kai's photos in `student_activity_center/family mart/`): lime-green walls, open chilled case (bento, rice balls,
    sandwiches, milk), glass-door drink fridges, bread rack, snack gondolas, wood-top counter with tea eggs / sweet potatoes / hot-dog
    roller / pastry warmer + tills, microwaves + coffee machine + cigarette shelf behind, ice-cream freezer, promo rack, FamiPort,
    Let's Café window band, gashapon machines on the gallery outside.
  - 美妝小舖: skincare/makeup wall shelves (boxes, pump bottles, jars, tubes, perfume, sheet masks), tester gondolas (lipsticks,
    palettes, blush, nail polish, mirrors), till.
  - 麗文 (photos in `student_activity_center/麗文/`): 3F = Apple corner (laptops/tablets on three light-wood tables, all-in-one desktops
    on the back-wall counter, product boxes) + checkout; 2F (國立中正大學書局 sign) = books (double-sided shelves, east-wall shelf,
    new-release table, west wall under a blue wall), stationery gondolas, 中正 merchandise (notebooks, mugs, totes, T-shirts, caps, keychains).
- Restrooms (`restroom(f)`, `WC`) on every floor right across corridor 2 from the square stair: shallow open entrance (water
  dispenser), 男 doorway on the left (west), 女 on the right; cubicles with doors (`addDoor(..., {open:true, color})`, E toggles),
  urinals, sinks + mirror.
- Player model: rigged CC0 Quaternius character, male or female (start-screen choice, remembered in localStorage, `?char=m|f`), drawn at `CHAR_SCALE` = 1.2× real size
  (visual only: collision stays person-sized), files in `web/models/` packed by `tools/pack_character.py`, credits in `CREDITS.md`. The box character is the fallback (`?boxman`).
  - `web/student.js` `dress(root, sex, look)` reshapes the base mesh at load (~70 ms): slims it, smooths the muscles, cuts T-shirt / hoodie / jeans from the smoothed shape
    (real skinned geometry, so `?gpu` shows clothes too), lofts sneakers, adds backpack + straps + flashlight. `randomLook()` picks clothes and colours.
  - `outfit.hold(raise, beam, fwd)` runs after the animation mixer: closes the right fist and lifts the arm so that the flashlight points along the beam.
  - Position tracks of all bones except root / pelvis are removed from the clips (`KEEP_POS`), otherwise they undo the narrower shoulders.
  - `?test=look` poses both sexes in every clip and measures whether arms, back or flashlight cut into each other (`clipping`).
  - Animation: idle/walk/jog/sprint blended by ground speed (`LOCO` clip speeds), crouch clips, jump loop in the air, landing pose. `?shot=…,dist,turn` rotates the character.
- Collision: every solid is a vertical prism (polygon + holes, y0..y1 or y0..top(x,z) for ramps); player = cylinder
  (R 0.35, HEAD 1.8, STEP 0.5) with push-out, ground snapping, ceilings; helix colliders available (unused now); uniform grid.
  Stairs are drawn as steps but walked as smooth ramps. Camera ray-marches the same colliders.
- Rendering: all static geometry merged per material (~38k tris); signs packed into one canvas atlas; atrium roof
  modules, roof columns, trees, bushes are InstancedMesh. WebGL by default; `?gpu` loads the three.webgpu build
  (WebGPURenderer → Dawn in Chrome, WebGL2 fallback; no AO on that path).
  - Look: sRGB output + ACES tone mapping; Poly Haven CC0 HDRI (`web/tex/sky_1k.hdr`) as environment + sky; N8AO
    (n8ao@2.0.1, needs postprocessing@6.39.4 in the import map) via EffectComposer → OutputPass, half-res.
  - Textures: CC0 only, in `web/tex/` with `CREDITS.md` (ambientCG mosaic recoloured to terracotta, concrete; HDRI).
    Never use the Google Maps reference images as textures (see `student_activity_center/REFERENCE_NOTES.md`).
  - Atrium roof: sawtooth glass + steel space frame (8 instanced modules) on tall round columns; entrance has a flat
    teal-glass canopy (camera occluder) with the 活動中心 band on the beam over the doors.
  - Realism pass: `worldPatch(mat, key, {vert, frag})` injects world-space GLSL (WebGL path only; give every material its own key):
    weathering on plaster/concrete, salmon tint on the mosaic, window panes that reflect the sky (`glassMask` roughness/metalness,
    per-pane tint + curtains), rippling lake, tile gloss. Trees/shrubs = instanced leaf cards (`treeModel`, `leafTex`) with wind;
    leaves near the camera dissolve. Grass blades = one instanced patch that follows the player (`GRASS_N`, `GRASS_R`).
    FXAA after OutputPass. All these textures are drawn in code (no image files).
  - Shadow map is redrawn every other frame (`autoUpdate = false`, WebGL only), so F3 draw calls alternate between two values.
    On a slow GPU `dynamicResolution` runs `lowSteps` after hitting PR_MIN: no grass blades, then no leaf shadows (`?low` forces both).
    The "≥ 60 fps" figure below is from before this pass: re-measure with `?bench`.
  - Camera: pitch −1.05..1.25; every camera sample is lifted ≥ 0.5 m above the floor under it; signs, railings and
    glass are not camera occluders (`cam:false`).
  - Performance: pixel ratio cap 1.5 + dynamic resolution (drops once, floor 1.0, if frames > 18.5 ms); one shadow
    light with a tight shadow camera fitted to `SHADOW_BOX`, 2048 map. Measured on Kai's MacBook (Intel Iris Plus),
    1280×760: ≥ 60 fps with AO, ~120 draw calls (settles at pixel ratio 1.0; ~32–39 fps at a fixed 1.5).
- Debug: `?test` walks 58 scripted routes (every stair/bridge/exit + wall/railing blocks) and prints PASS/FAIL;
  `?shot=x,y,z,yaw,pitch,dist[&nohud]` places player/camera for screenshots. Headless Chrome works with `file://`
  + `--allow-file-access-from-files --use-angle=swiftshader --enable-unsafe-swiftshader`.
  F3 / `?stats` = stats overlay (fps, draw calls, triangles, textures). `?bench=x,y,z,yaw,pitch,dist` = 6 s warm-up +
  6 s measured camera spin, prints fps/p95/draw calls (use real GPU: `--use-angle=metal --disable-gpu-vsync
  --disable-frame-rate-limit --disable-renderer-backgrounding`). Overrides: `?pr= ?shadowmap= ?aos= ?aod= ?noao ?noenv
  ?aoview` (AO buffer only).
- Approximations to revisit with Kai: room sizes (from the drawing's scale), 2F under the entrance hall (solid now), 演藝廳 wings (narrower than the real 8 m),
  4F extent (north + west only), real club names. No door leaves yet (openings only).

## Ghost mode (single player, steps 1–15 done) — rules + build steps in `docs/GAMEPLAY.md`
- `web/ghost-game.js`: rules + ghost AI, no Three.js/DOM (will move to the server). All numbers in its `GAME` block. It asks a `world` object
  (`inArea, sees, bushAt, move, walkable, doorAhead …`) about the building; `sac.html` builds that (`ghostWorld`) on top of the player's colliders.
- `web/ghost-tests.js`: rule tests on an empty field; run by `?test` (also works in Node). `runGhostTests` in `sac.html` tests the real building.
- `sac.html` "GHOST MODE" section: model, HUD, session (`startGhost`, `updateGhost`). `?ghost` starts it directly, `?ghostdebug` shows state, cone, path, waypoints.
- Waypoints (`layNav`): seeds = points of the `?test` routes (`testRoutes()`) + both sides of every doorway (`OPENINGS`, filled by `wallLine`), then a 3.5 m
  grid spreads over everything walkable (~4,300 nodes, ~1 s; laid in slices behind the start screen). Nothing to maintain by hand when rooms change.
- Item spots: `ITEMS` (`roomSpot(name, u, v, h, du, dv)` = a room's local frame from `ROOMS`; x, y, z = the point the item rests on, `rot` = where its front looks). `TABLE_FREE` keeps a corner of club tables clear.
  Models: `makeItem` (real size, `joinParts` merges them). `testItemPlaces` (in `?test=items`) raycasts the drawn scene: resting, nothing cutting in, not hidden.
- Club names: `CLUBS` needs one name per club room (43 now), otherwise an error is logged and `?test` fails.
- Picking up: `game.target(player)` = what the E button is for, `pick: id` in the player = take it (checked again in the rules). `useUI` chooses between door and item by view angle.
  Colliders have `wall` (nothing can be picked up through it: walls, doors, glass).
- `web/ghost-voice.js`: restroom screams (`speechSynthesis`, `chooseVoice`), `?voicetest` page. `web/sounds/scream_f.mp3` / `scream_m.mp3` replace them if present (otherwise two harmless 404s in the console).
- Piano (鋼琴社): `PIANO` in `sac.html` (model, 88 instanced keys, collider), melodies `PIANO_TUNES` and rules in `ghost-game.js`.
- Mystery items: kinds `MYSTERY` and effects (`use`, `effects`) in `ghost-game.js`; models `makeMystery`, messages `MYSTERY_TEXT`, HUD line `#fx` in `sac.html`. `move()` reads `ghostGame.effects` (tea / bento).
- Theatre vision: `game.scare` in the rules (not in `game.ghosts`), drawn by `updateVision` with a borrowed lamp light (`SCARE`); `?scare` = every time.
- Noise: `noise(pos)` in the rules sends the nearest free ghost to look (state `check`).
- `web/ghost-sound.js`: every sound made with Web Audio (no files). `soundPlace(x, y, z)` gives pan / volume / muffling.
- Night (`NIGHT` constants, `setNight`, `updateNight`): only in ghost mode, explore stays daytime. One shadowless SpotLight (flashlight) + 3 PointLights that move to the
  nearest still-working ceiling lamps (`LAMPS`) + `self` (faint glow round the player) + `bounce` (where the beam lands). `openSky()` = share of open sky above the player, blends `indoor` / `open` moonlight.
  Brightness slider: `BRIGHT`, stored in localStorage `sacBright`. New lights = new shaders: `beginGhost` compiles them behind a "Loading" label. Unlit materials must be added to `NIGHT_DIM` (a colour, or null = lit like everything else at night).
- Darker night + real items vs. before (3 ghosts, uncapped, 1280×760, atrium / 麗文 2F): ~985 / ~950 → ~900 / ~915 fps.
- New student models vs. the old ones (3 ghosts, uncapped, 1280×760, atrium close-up): ~990 → ~920 fps. Screenshots in `docs/screenshots/`.
- `?ghost&bench` measures the named views in `BENCH_VIEWS` (atrium, liwen, piano = 鋼琴社 with the piano playing, restroom; 12 s each), `?bench=piano,restroom` some of them, `?bench=x,y,z,yaw,pitch,dist` any place.
  Don't read fps from screenshots taken while the test suite runs: any room then drops.
- `?ghost&bench=…` spawns all 3 ghosts; `?countdown=20` shortens the countdown. Night scene, RTX 4060 Ti: 200 fps with vsync (200 Hz); uncapped (measured with two ghosts) ~790 fps at 1280×760, ~320–370 at 2560×1440. Not measured on a slow GPU or phone yet.
- Colliders have `cam` (stops the camera) and `see` (stops the ghost's sight: solid furniture yes, glass / railings no); `solid()` sets `see` from the material.
- Camera: `placeCamera(visY, dt, want)`, `SHOULDER` m to the right in ghost mode only; `?test=items` checks 2500 random views for walls. E picks by `viewRay()` / `offCentre` (screen centre).
- Night light shaders: `THREE.ShaderChunk.lights_fragment_begin` is patched near the top of `sac.html`: a point light with decay 0 = the even glow (`NIGHT.self`), every spot light = the
  flashlight with its own fall-off (`WRAP`, `CURVE`, `NIGHT.flash[2]` = distance where 1/e is left). Adding another point light with decay 0 or another spot light would use these too. `?gpu` uses plain lights.
- Empty flashlight: `SPARE_*` in `GAME`, `game.spare` / `spareWait`, player input `spark`; `lightOn()` = any light, `flash.on` = the normal one.
- Kneeling: `player.kneel` / `kneelT` (blend 0..1), numbers `KNEEL_*` in `GAME`; works in explore mode too.
- Battery rules are in `ghost-game.js` (`BATTERY_*`, `power`, `placeBattery`); batteries stand on `nav.spots` = free places on furniture
  (`laySpots`: samples the `TOPS` that `solid()` records for `TOP_KEYS` materials, skips props / colliders / `TOP_BLOCK`; each has `stand`, a place to pick it up from). Nothing to maintain by hand.
  `NIGHT.itemDark` keeps working lamps away from items.
- `?test` parts, for running in parallel: `?test=routes`, `rules`, `items`, `spots`, `patrol`, `spread`, `chase`, `look` (comma-separated; plain `?test` = all).

## Roadmap after that
0. Polish 活動中心 from Kai's feedback (more photos of 1F offices / 4F / 演藝廳 would help); campus around it as scenery.
1. Multiplayer: Node + Colyseus server, lobby with room codes, players see each other.
2. Roles & phases: lobby → hide (30 s, seekers blind) → seek (3 min) → results; tag to catch.
3. Hiding mechanics: line of sight, bushes/cars/furniture cover, crouch, footstep sounds, seeker ping.
4. Scoring, polish, deploy (Render / Fly.io).

## Conventions
- Kai prefers step-by-step progress with something runnable after each step, and concise explanations.
- Keep tunables as named constants at the top of their section (FLOOR, WALK, SPRINT, JUMP, SENS_X, ...).
