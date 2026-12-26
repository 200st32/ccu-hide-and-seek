# Ghost mode (single player) — rules

Played in 活動中心 (`web/sac.html`). Every number below is a named constant in the `GAME` block of `web/ghost-game.js`.

## Goal
- **Win:** find 5 items, then escape through the main entrance (3F).
- **Lose:** 3 lives gone. Collected items are kept when caught.

## Items
Each item randomly picks 1 of its 2 spots per game. No two club rooms have the same name, so a hint always means one room.

- **They look like normal objects:** real-life size, resting on a counter, table or the floor, or leaning on a wall. Same light, shadows and fog as
  everything else. No glow, floating, spinning or fading.
- If similar things are nearby, the real item has a clear difference (a red strap, a name label).
- **Picking up:** no automatic pick-up. Within 1.6 m, looking roughly at it and with no wall between, a button shows "E 撿起 學生證 Pick up
  Student ID" (tap it on touch screens). A short sound plays. It also works while kneeling.
- If several things are in reach (items, batteries, doors), E uses the one nearest the screen centre.

| Item | Spot A | Spot B |
|---|---|---|
| 學生證 Student ID | 生活輔導組 | FamilyMart counter |
| 筆記本 Notebook | 麗文 2F stationery | 文學社 |
| 信件 Letter | 郵局 counter | mailbox outside 郵局 |
| 急救箱 First-aid kit | 健康中心 | 急救社 |
| 吉他 Guitar | 吉他社 | 演藝廳 back stage |

## Player
Speed and stamina are the same as in explore mode (jog 4.5 m/s, sprint 7.5 m/s).

## Camera
In ghost mode the camera looks over the right shoulder (0.5 m to the side), so that the character doesn't cover the middle of the beam. It moves
back in where a wall is in the way and never goes into one. Explore mode keeps the camera straight behind.

## Ghost
- Patrols at 3 m/s, chases at 8.25 m/s, never tires. Uses stairs and doors, can't pass through walls.
- **Sight:** 110° cone, 25 m, or 12 m if the player's flashlight is off. Walls block it.
  Bushes hide the player unless the ghost saw them go in.
- **On seeing the player:** 0.5 s scream, then sprint.
- **Turning:** in a chase, a turn over 60° makes it stop for 1 s. Smaller turns don't.
- **Lost the player:** go to where it last saw them, search 8 s, then patrol.
- **Catch:** within 1.2 m the player loses 1 life and the ghost freezes 5 s. The player can move, and is immune until
  2 s after it unfreezes.

## Countdown
5:00 on screen. At 0:00 a second ghost spawns on another floor, far from the player, with a loud warning. The countdown then
restarts at 5:00, and at 0:00 a third ghost spawns with the same distance and warning rules. Maximum 3 ghosts. After that a ghost
count replaces the countdown.
Ghosts don't stack: when patrolling, they pick different areas.

## Kneeling (step 7)
- C toggles kneeling (plus a touch button). Speed 2 m/s, no sprint or jump. Pressing Shift or Space stands up. Not Ctrl.
- Animations: `Crouch_Idle_Loop` and `Crouch_Fwd_Loop` from `anims.glb`.
- The camera, the flashlight and the points of the player the ghost can see (about 0.9 and 0.4 m; built as 0.8 and 0.4 so that the 0.96 m FamilyMart counter hides you) are lower, so low cover really
  blocks the ghost's sight.
- A ghost's sight range is 40% shorter against a kneeling player. It can still catch a kneeling player.

## Flashlight battery (step 8)
- 120 s of light when full, drains only while on. Starts full. Battery bar on the HUD.
- Below 20% the light dims and flickers. At 0 it turns off.
- **Empty:** F gives 2 s of weak, flickering light, then nothing for 6 s. The ghost sees the player from 25 m during those 2 s, as with a normal light.
- A battery adds 60 s, up to full. If the flashlight is already full, the battery stays there.
- 5 batteries in the building at once, spread over the floors (never more than 2 on one). 20 s after one is taken a new one appears at a
  random spot the player can reach, at least 25 m from the player and out of sight.
- They stand on tables, counters, shelves and benches, never on the floor.
- About 1.5 × real size, bright yellow and black. A faint glint within 5 m without the beam, a strong one in the beam within 15 m, and a soft
  beep every 4 s within 6 m.
- Batteries are picked up with the same button as items. With a full flashlight it says "電量已滿 Full" and the battery stays there.

## Restroom easter egg (step 12)
- The male character walks into 女廁: a female voice screams "啊！有色狼！". The female character walks into 男廁: a male voice does. With a
  subtitle on screen. Once per restroom per game. The nearest ghost comes to check the noise.
- The voice is the browser's own (`speechSynthesis`): a zh-TW voice, or another Chinese one if there is none, at full volume. Female: pitch 1.6,
  rate 1.2. Male: pitch 0.6, rate 1.1. A voice of the right gender is chosen by name (曉臻, 曉雨, Hanhan, Yating / 雲哲, Zhiwei); if
  there is none, the pitch makes the difference.
- A short shriek made with Web Audio comes just before the words. No Chinese voice: only the shriek and the subtitle. M mutes everything.
- If `web/sounds/scream_f.mp3` or `scream_m.mp3` exists, that file is played instead.
- `?voicetest`: a page with a button for each scream and the names of the voices used.

## Piano (step 13)
An upright piano and bench stand in 鋼琴社 (3F). When the player enters, it plays one of 3 short original melodies (4 to 8 notes) by itself, with the
keys moving. It stops when the flashlight hits it. At most once every 60 s.

## Theatre scare (step 14)
- On entering 演藝廳: 60% chance, at most once per game. A spotlight snaps on and the ghost stands centre stage with its back to the player. After 2 s
  its head slowly turns, the light goes out with a bang, and it is gone.
- The beam has soft edges, fades toward the floor, and a little dust floats in it.
- It is only a vision: it can't catch the player and isn't one of the real ghosts.
- `?scare` makes it happen every time.

## Mystery items (step 15)
6 in the building, one of each kind, at random reachable spots on surfaces, never where a battery or one of the 5 items can be. The button only says
"E 撿起 ? Pick up". They are used as soon as they are picked up, with a message saying what happened. They don't respawn.

| Good | Effect | Bad | Effect |
|---|---|---|---|
| 珍珠奶茶 Bubble tea | no stamina loss for 10 s | 過期便當 Expired bento | no sprint for 10 s |
| 平安符 Lucky charm | blocks the next catch (shown by the hearts) | 鬧鐘 Alarm clock | rings 5 s, the nearest ghost comes |
| 綠色餅乾 Green snack | nearest ghost freezes 5 s | 黃色餅乾 Yellow snack | nearest ghost 15% faster for 10 s |

How to tell: the bad bento has flies, the clock ticks, and the two snack bags differ only in colour. No real brands.

## Night
- **Light off, indoors:** walls, doors and furniture are visible within about 4 m, dark shapes to about 8 m, nothing useful beyond that.
  A very faint glow around the player (about 4 m, no shadow) keeps it from being fully black. It is even: no bright patch on a wall nearby, and
  pale walls stay darker than they were in the first night version.
- **Outdoors and in the atrium** moonlight stays a little brighter: enough to find the way, not to spot items.
- The few working lamps are small islands of light. The ghosts' eyes are visible in the dark from far away.
- **Light on:** the beam clearly beats the darkness, with some soft bounce light around the spot it hits. It fades gradually to almost nothing
  at about 25 m. Nothing ends in a hard black edge, with the light on or off.
- **Brightness slider** on the start screen with a test image: "turn it down until the left symbol is barely visible". The setting is remembered.

## Student look (step 9)
- Both characters look like Taiwanese university students: slimmer and less muscular, hoodie or T-shirt, jeans, sneakers, backpack,
  in varied colours. CC0 or original models only, credited in `web/models/CREDITS.md`. No brand logos.
- A flashlight in the right hand, attached to the hand bone. That arm is raised when the light is on, over the walk, sprint and kneel
  animations. The beam starts at the flashlight.
- Backpack and flashlight don't cut through the body.

## HUD
The box with the controls disappears 20 s after the game starts. H shows or hides it. The minimap has dark night colours in ghost mode. Item checklist (中文 + English) bottom right, ticked when found. On touch screens it sits above the Jump button.

## Build steps
1. One ghost on the 1F atrium only: patrol, sight, chase, turn stop, catch, 3 lives, game over, restart.
   `?ghostdebug` shows its state, cone and path.
2. Waypoint graph for all floors, stairs and doors, reusing the `?test` routes. Test that the ghost can reach every item spot.
3. Items, checklist, exit, win screen.
4. Countdown and second ghost.
5. Scary mood: night lighting, flashlight (F key), flickering lights, original ghost model, heartbeat, footsteps and scream
   made with Web Audio. No gore. Check the frame rate with `?bench`.
6. Third ghost, and ghosts that patrol different areas.
7. Kneeling. Test: behind a counter the player is seen when standing and not seen when kneeling.
8. Flashlight battery. Screenshots with the light on and off.
9. Student look. Screenshots from the front, side and back, standing, running and kneeling. `?bench` before and after, with 3 ghosts.
10. Playtest fixes: no duplicate club names; items that look like normal objects + pick-up button; darker night + brightness slider.
    Screenshots of all 10 item spots, and of the night before and after.
11. Polish: shoulder camera, even glow, beam that fades out, weak light from an empty flashlight, night minimap.
12. Batteries easier to find; restroom easter egg.
13. Piano in 鋼琴社.
14. Theatre scare.
15. Mystery items. `?bench` with 3 ghosts and screenshots of every new object.

The ghost and game rules stay separate from rendering, so they can move to the multiplayer server later.

## Details the rules left open (how it is built now)
- **A turn** is the ghost's change of running direction within 0.35 s, so dodging sideways close to it also makes it stop.
- **Lost:** it runs to the last seen place at chase speed. If it sees the player on the way, the chase goes on without a new scream;
  once it is searching or patrolling, a new sighting means a new scream.
- **Catching** also works from behind, but not through walls, and not while the player is hidden in a bush.
- **While immune** the player can still be seen and chased, just not caught.
- In a chase the ghost can climb anything the player can jump onto (planters, counters), so there is no safe spot on top of things.
- **Flashlight:** on at the start, F (or the 手電筒 button) toggles it. It stutters when the ghost is within 9 m (looks only, no effect on the rules).
- **The ghost** is 夜巡管理員 The Night Warden: a caretaker's ragged raincoat with nobody inside, with the building's keys on its belt.
  Eyes: amber = patrolling, red = it has seen you, blue = frozen.
- **Sounds** (M = mute): heartbeat faster as a ghost gets near, its boots and keys (from its direction, muffled on other floors), scream, doors, wind.
- **Doors:** the ghost opens a closed door on its way and closes it behind it, except in a chase. An open door it left behind is a clue.
- **Items:** "looking roughly at it" means within 50° of the view direction, seen from above. The checklist names both possible places (hidden on phones to save space).
- **New ghosts** appear at a random indoor place at least 40 m from the player, on another floor. All ghosts share the player's immunity; only the one that caught freezes.
- **Cover:** solid furniture (counters, shelves, sofas, beds, planters) blocks the ghost's sight, standing or kneeling. Glass, railings and tables with
  open legs don't. Kneeling also works in explore mode.
- **Student look:** T-shirt or hoodie and all colours are picked at random each time the page loads. The flashlight is only in the hand in ghost mode. The raised arm
  follows the view up to about 60° to each side; the beam always goes where the camera looks.
- **Batteries:** "full" means 99.5% or more, so a flashlight that has just been switched on doesn't use one up. The 5 at the start follow the same distance and sight rules.
- **Noise:** the nearest ghost that is patrolling or searching goes to the place at 4.5 m/s and searches there for 8 s. A ghost that is chasing or frozen doesn't react.
- **Subtitle and scream** also come when the player runs through; the restroom entrance in front of the doorways doesn't count.
- **Piano:** "hits it" means pointing within 22° of the keys (seen from above) from up to 15 m, with nothing between. It always gets to play for 1 s.
  Without the light it plays to the end (4 to 6 s). Ghosts don't react to it.
- **Theatre:** the 60% is rolled at every entry until it has happened once. The light waits until the player looks at the stage (within 40°) from the audience side.
  The whole scene takes 4.3 s. Real ghosts don't react to it.
- **Places for batteries and mystery items:** found automatically on furniture tops 0.4 to 1 m high, inside the building, where the player can stand next to them
  and see them. Two things are never closer than 1.5 m. Mystery items are at least 15 m apart.
- **Lucky charm:** the ghost still freezes 5 s and the player is immune as after a normal catch, only no life is lost. It is kept until used.
- **Nearest ghost** = shortest straight distance, one floor counts as 16 m. The green snack picks one that isn't frozen already.
- **Alarm clock:** rings where it lies; if every ghost is busy, the first one that is free within the 5 s comes. Its ticking is heard within 5 m.
- Bubble tea and bento at the same time: no sprint wins.
- `?ghostdebug` lists where the mystery items are.
- **E button:** a battery that a full flashlight can't take never blocks a door button. Glass counts as a wall, furniture doesn't.
- **Beam:** it tilts down further when the player looks down, so that it lights a table right in front of them. Near things get less light, so they don't turn plain white.
- **Darkness:** no working lamp hangs near an item. Moonlight follows the player: it fades in under the open sky or the glass roof and out indoors (about 1 s).
  Signs are lit by the flashlight like everything else, and screens hardly glow at night.
- **Brightness** only changes ghost mode, by up to 1.3 stops either way. The left test symbol is as bright as a wall about 8 m away without the flashlight.
- **Different areas:** a patrolling ghost picks its next place at least 30 m from where the other ghosts are and are going (one floor counts as 16 m). Their ways can still cross.
- `?countdown=20` in the address makes new ghosts come every 20 s, for trying things out.
- **Escaping** means walking out through the main doors from inside. Going out another way, or without everything, doesn't count.
- The game starts in the entrance hall (3F), all doors closed. The ghost starts at least 45 m away.
- **Stairs:** the half-turns of the two switchback stairs are turns over 60°, so the ghost stops there in a chase.
