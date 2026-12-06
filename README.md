# FOW

A **2D top-down game prototype** built with TypeScript and HTML Canvas.

The project is still in an early prototype stage. The main focus right now is experimenting with core gameplay/engine systems, especially **fog of war**.

## Current Prototype Features

- **Top-down 2D world** rendered on layered canvases (`world` + `HUD`).
- **Fog of war / visibility**:
  - The world is darkened by a fog layer.
  - Light areas are revealed by player/light masks.
  - Occlusion/shadows are computed against polygons (`drawShadow`).
- **Procedural world generation**:
  - Deterministic obstacle placement and random polygon shapes.
  - Cave/noise-style background generation.
- **Navigation & movement**:
  - Navmesh built by triangulating walkable space.
  - Bidirectional A*-style path search over triangle portals.
  - Path smoothing/tuning for movement around corners.
  - Basic physics-style player movement (force, rotation, collision checks).
- **Camera system**:
  - World-to-screen camera with zoom.
  - Static/movement/fog/debug render layers.
- **Spatial indexing**:
  - Custom quadtree for static objects and navmesh triangles.
- **Debug HUD**:
  - Simple frame-time/frame-count overlay.

## Controls (Prototype)

- **Right-click**: set a movement target (pathfinding to clicked world point).
- **Mouse near screen edge**: pan camera.
- **Mouse wheel**: zoom camera.
- **Shift + mouse wheel**: adjust player light radius.

## Algorithms Used

- **Value noise** (`src/game/cave.ts`): generates the cave/noise-style background pattern.
- **Marching squares** (`src/game/cave.ts`): converts sampled noise values into contour polygons for the cave fill.
- **NavMesh generation** (`src/game/navigationMesh.ts`): builds walkable navigation space from world bounds/obstacles using polygon clipping (`polygon-clipping`) and convex partitioning/hole removal (`poly-partition`).
- **Bidirectional Dijkstra/A\* hybrid path search** (`src/game/A*.ts`): searches across navmesh triangle portals using cost + heuristic scoring from both start and target.
- **Simple Stupid Funnel (SSF)-style path smoothing** (`src/game/tunePath.ts`): tightens portal paths and offsets corners for body clearance (custom implementation).
- **Quadtree spatial partitioning** (`src/game/classes/QuadTree.ts`): indexes static objects and navmesh triangles for queries/collision/lookup.
- **Custom shadow/visibility casting** (`src/game/shape/shadow.ts`): computes light occlusion against polygons for fog-of-war visibility.
- **Geometry helpers** (`src/game/tools.ts`, `src/game/utils.ts`): ray casting / point-in-polygon, segment intersection, circle-polygon intersection, vector math, etc.
- **Deterministic PRNG/hashing** (`src/game/noise.ts`, `src/game/cave.ts`): seeded/randomized-but-repeatable world generation.

*Note:* `earcut` and `src/game/spline.ts` (Catmull-Rom) exist in the project but are not currently wired into the main game flow.

## Tech Stack

- TypeScript
- Vite
- HTML Canvas / OffscreenCanvas
- `polygon-clipping` and `poly-partition` (navmesh geometry)

## Getting Started

```bash
npm install
npm run dev
```

Then open the local Vite URL and click **Play Game** (or open `/game.html`).

### Other scripts

```bash
npm run build
npm run preview
```

## Project Structure (high level)

```text
src/
  main.ts            # Landing page / entry to game page
  game.ts            # Game loop, input, HUD/debug rendering
  game/
    setup.ts         # Canvas/world setup and shared state
    init.ts          # World/static texture/navmesh initialization
    noise.ts         # Procedural generation + player/camera bootstrap
    cave.ts          # Cave/noise background generation
    A*.ts            # Path search over navmesh triangles
    tunePath.ts      # Path portal smoothing
    navigationMesh.ts# Navmesh triangulation
    classes/         # Camera, player, quadtree, physics, light, etc.
    shape/           # Drawing/shadow algorithms
docs/                # Implementation notes for selected systems
```

## Status

This is a **prototype / work in progress**. APIs, gameplay, visuals, and code structure may change quickly as systems are experimented with and refined.
