# neon-drift-arena

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/madinzgod/neon-drift-arena/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/madinzgod/neon-drift-arena/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Neon Drift Arena** — an original one-screen wave-survival arcade game that plays offline in a desktop browser. One ship in a neon arena against an endless swarm: drifters that hunt you, dashers that telegraph and lunge, bulwarks that crack into two drifters when they break. Every kill drops score orbs; the gold SURGE CORE triples your points for 8 seconds — but while it burns, the swarm warps in half again as fast.

- Score at the top, ships (lives) in the top-right corner, wave number top-centre, game over with final score
- Waves escalate in size, speed and mix; wave-clear bonuses pay for survival
- Screen shake, particles, floating score popups, thrust flame, warp-in telegraphs
- Instant restart: Space or click, and you are straight back in the arena
- Sound is synthesised live with WebAudio oscillators — no audio files, no network
- Deterministic seeded runs: `?shot=cover|early|neardeath|over&seed=N` stages real gameplay frames for screenshots

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html`. To hand the entry in the way the grader does:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: WASD / arrow keys drift · mouse aims · hold click or Space to fire · P pauses · M mutes · Space / click starts and restarts.

---

<sub>Entered on [make.fun](https://make.fun/?ref=nnk13219&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
