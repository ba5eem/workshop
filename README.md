# Workshop by cyclebyte

Build a machine that gets a ball into a basket. Drop in a ramp, let a switch start a car, send a ball through a pipe, or aim a flashlight through a magnifier to create an updraft. Then run the machine and see where your plan goes.

**Free to play. No ads. No tracking.**

[Play Workshop](https://polite-wave-08291e810.3.azurestaticapps.net/) · [Tutorial](https://polite-wave-08291e810.3.azurestaticapps.net/#tutorial) · [cyclebyte.dev](https://cyclebyte.dev/)

![The First Drop in Light mode. Two ramps guide the ball into a red basket, with its path traced across the assembly board.](docs/screenshots/challenge.webp)

## Pick a way to play

- **Challenges** have 16 puzzles across six worlds. Hard starts each puzzle with a ball and a target. Easy uses the original setups. Show hints whenever you want them.
- **Sandbox** gives you all 30 built-in parts, from springs and conveyors to portals and a clockwork cat. The Gravity Engine lets you change the direction and strength of gravity.
- **Part Foundry** lets you choose a mechanism, customize the part’s size, finish, and power, then save it to Sandbox.
- **Campaign progress** tracks medals and best scores. Clear challenges to earn credits and unlock more parts for challenge builds.

![Sandbox in Node mode. The board holds original models of a pipe, a switch, a robot, a toy rocket, and other parts.](docs/screenshots/sandbox.webp)

## Controls

Select a part from the bin, then click or tap the board to place it. Select a placed part to move it, rotate it, or remove it. Hold **R** and press **←** or **→** to rotate, or use the on-board rotate buttons. Press **Space** to run or stop a test.

The terminal under the board also accepts commands. Enter coordinates to add a part directly at a grid position.

| Command | What it does |
| --- | --- |
| `/add ramp` | Select a ramp, or place it in its matching slot if hints are on |
| `/add ramp -4 1.5` | Place a ramp at a specific position |
| `/hint` | Reveal the next suggested placement |
| `/run` and `/stop` | Start or stop a test |
| `/undo` | Undo the last edit |
| `/help` | List all terminal commands |

![Part Foundry with a blue illuminated cube and controls for the part mechanism, finish, length, and power.](docs/screenshots/foundry.webp)

## Run locally

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
```

Run `npm run build` to create the static site in `dist/`. Use `npm run preview` to check the production build locally.

Workshop uses Vite, Three.js, and a fixed-step simulation. The board falls back to Canvas on devices without suitable WebGL acceleration. Builds, settings, and progress stay in browser storage. Pushes to `main` trigger the Azure Static Web Apps workflow.

[View deployments](https://github.com/ba5eem/workshop/actions/workflows/azure-static-web-apps.yml)
