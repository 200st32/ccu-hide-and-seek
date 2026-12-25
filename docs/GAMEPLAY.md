# Ghost mode (single player) — rules

Played in 活動中心 (`web/sac.html`). Every number below is a named constant in the `GAME` block of `web/ghost-game.js`.

## Goal
- **Win:** find 5 items, then escape through the main entrance (3F).
- **Lose:** 3 lives gone. Collected items are kept when caught.

## Items
Each item randomly picks 1 of its 2 spots per game.

| Item | Spot A | Spot B |
|---|---|---|
| 學生證 Student ID | 生活輔導組 | FamilyMart counter |
| 筆記本 Notebook | 麗文 2F stationery | 文學社 |
| 信件 Letter | 郵局 counter | mailbox outside 郵局 |
| 急救箱 First-aid kit | 健康中心 | 急救社 |
| 吉他 Guitar | 吉他社 | 演藝廳 back stage |

## Player
Speed and stamina are the same as in explore mode (jog 4.5 m/s, sprint 7.5 m/s).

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
5:00 on screen. At 0:00 a second ghost spawns on another floor, far from the player, with a loud warning.

## HUD
Item checklist (中文 + English) bottom right, ticked when found. On touch screens it sits above the Jump button.

## Build steps
1. One ghost on the 1F atrium only: patrol, sight, chase, turn stop, catch, 3 lives, game over, restart.
   `?ghostdebug` shows its state, cone and path.
2. Waypoint graph for all floors, stairs and doors, reusing the `?test` routes. Test that the ghost can reach every item spot.
3. Items, checklist, exit, win screen.
4. Countdown and second ghost.
5. Scary mood: night lighting, flashlight (F key), flickering lights, original ghost model, heartbeat, footsteps and scream
   made with Web Audio. No gore. Check the frame rate with `?bench`.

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
- **Items** are picked up by walking up to them (1.6 m, not through walls). The checklist names both possible places (hidden on phones to save space).
- **Second ghost:** a random indoor place at least 40 m away on another floor. Both ghosts share the player's immunity; only the one that caught freezes.
- **Escaping** means walking out through the main doors from inside. Going out another way, or without everything, doesn't count.
- The game starts in the entrance hall (3F), all doors closed. The ghost starts at least 45 m away.
- **Stairs:** the half-turns of the two switchback stairs are turns over 60°, so the ghost stops there in a chase.
