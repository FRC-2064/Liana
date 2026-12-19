# Liana · FRC 2064 Control Board

Liana is a local-first web control board for **FRC Team 2064**, built with **Svelte 5**, **SvelteKit**, and **`@frc2064/ui`**. It runs locally on the Driver Station laptop (`http://localhost:5811`), connects directly to WPILib NetworkTables 4 over WebSocket, and works 100% offline on the competition field.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5811` in your browser.

### Production / Driver Station Launch

```bash
npm run build
npm start -- --open
```

Set `PORT` or `HOST` environment variables to override the default `127.0.0.1:5811`.

## Features

- **Direct NetworkTables 4 (WebSocket + MessagePack):** Connects to `ws://10.XX.YY.2:5810` (Robot), `ws://127.0.0.1:5810` (Simulation), or runs offline in **UI Test** mode with seeded values—switching modes live without restarting.
- **PathPlanner Auto Previews & Robot Sync:**
  - Click **Sync robot** in the Autonomous card or Settings modal to pull `/home/lvuser/deploy/pathplanner/{autos,paths}` (and optional `/home/lvuser/deploy/gifs`) from the roboRIO over SFTP into `.liana-cache/`.
  - Or point **Local GIF or PathPlanner folder** in Settings to a local robot repo's `src/main/deploy/pathplanner` directory or GIF folder.
  - Renders PathPlanner `.auto` / `.path` Bézier trajectories directly as an animated field preview, or displays `.gif`/`.webp`/`.png` files when available.
- **`@frc2064/ui` Design System:** Borderless Material 3 Expressive tonal surfaces, Dark & Light themes, offline-bundled `Google Sans Flex` & `JetBrains Mono` fonts, and a live NetworkTables Inspector drawer.
- **Modular Season Layouts:** Includes **Reefscape 2025**, **Prototype 2026**, and **Student Example**.

## Creating a New Layout

1. Copy `src/lib/layouts/example/` to a new folder (e.g. `src/lib/layouts/2027/`).
2. Edit `values.ts`, `topics.ts`, and your layout Svelte component.
3. Register it in `src/lib/layouts/registry.ts`.

## Verification

```bash
npm run check
npm test
npm run build
```
