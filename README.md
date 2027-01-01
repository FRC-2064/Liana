# Liana

Liana is the control board we use on Team 2064. It runs on the Driver Station laptop and talks to the robot over NetworkTables 4.

If you're working on the intake, one of the first things you'd probably want to know is whether the robot thinks it has a game piece. We can have the robot publish a boolean and use that to show **Loaded** or **Empty** on the board. What's nice about doing it this way is that you can work on the board before you even have an intake.

## Trying it without a robot

With Node.js and npm installed, run

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:5811>. The first time you open Liana it'll try to connect to the robot. Click **Switch to UI Test**, then go to **Settings**, pick **Student Example** as the active layout and click **Save settings**.

Look at **Has piece**. It should say **Empty**. In [topics.ts](src/lib/layouts/example/topics.ts), find `hasGamePiece` and change its `testValue` to `true`. Reload the page and it should say **Loaded**. You can change it back when you're done.

## Connecting to robot code

You can switch modes in Settings while Liana is running.

| Mode | Where the values come from |
| --- | --- |
| UI Test | Each topic starts with its `testValue`. Changes stay in memory. |
| Simulation | The local robot simulator at `127.0.0.1:5810`. |
| Robot | The roboRIO at the address for your team number. For 2064 that's `10.20.64.2:5810`. |

Liana remembers the mode in your browser. If the board worked in UI Test but the values aren't changing in Simulation or Robot, open the **NetworkTables inspector** and check the topic name and type against the robot code.

For the example above we wrote `Example/HasGamePiece` in the layout. [Liana adds the prefix](src/lib/nt/types.ts), so the robot needs to publish a boolean on `Liana/Example/HasGamePiece`. Putting the prefix in the layout as well would give you `Liana/Liana/Example/HasGamePiece`.

## Trying a hold without a robot

In **UI Test**, open **Student Example** and press **Hold to test** with a finger, mouse, Space or Enter. The button shows **Active** until you release it. Try sliding off the button before lifting your finger, switching windows during a hold, and pressing again. **Shot offset** steps immediately and repeats while held. Start a swipe outside the buttons to scroll.

For **Simulation**, have the local simulator publish an initial Boolean `false` on `Liana/Example/Momentary`. Check the simulator log for one `true` on press and one `false` on release. Interrupt the connection during a hold and confirm Liana sends `false` when it reconnects. A disconnected browser cannot deliver a release immediately. Use a robot-side timeout before adapting this example to a live mechanism.

## Running it on the Driver Station

Install the dependencies with `npm ci` while you have internet access. Build once, then use the start command each time you need the board. Rebuild after changing the code.

```sh
npm run build
npm start -- --open
```

The [launcher](scripts/start.mjs) opens the browser at `127.0.0.1:5811` by default. You can override that with `HOST` and `PORT`. The board uses SvelteKit, Svelte 5 and `@frc2064/ui`. The light and dark themes and both fonts, Google Sans Flex and JetBrains Mono, are bundled locally. At the field you only need a connection to the robot for live data. The browser connects directly over WebSocket using MessagePack.

## Previewing an auto

In **Settings → Local GIF or PathPlanner folder**, enter the path to your robot project's `src/main/deploy/pathplanner` directory. Liana reads the `.auto` and `.path` files and animates the Bézier curves on the field. You can also point it at a folder of GIF, WebP, PNG or JPEG files named after the autos.

If you have the robot, click **Sync robot** on the Autonomous card or **Sync from robot** in Settings. This copies `pathplanner/autos`, `pathplanner/paths` and any `gifs` from `/home/lvuser/deploy` over SFTP into `.liana-cache/` on the laptop.

If you're still seeing an old preview after syncing, check the local folder first. [The preview code](src/lib/server/pathplanner.ts) looks there before it checks the robot cache and finally `static/gifs`.

## Making a layout for a new season

1. Copy [the student example](src/lib/layouts/example) to a new folder under `src/lib/layouts`. [Reefscape 2025](src/lib/layouts/2025) and [Prototype 2026](src/lib/layouts/2026) are larger examples.
2. Set the options and defaults in `values.ts`, define the NetworkTables topics in `topics.ts` and put the controls in the Svelte component.
3. Import the component and give it a unique ID in [registry.ts](src/lib/layouts/registry.ts). Try it in UI Test, then check the topics against your simulator.

Run the checks from the root of the repo.

```sh
npm run check
npm test
npm run build
```
