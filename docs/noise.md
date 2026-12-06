# Noise / World Generation (`src/game/noise.ts`)

Despite the file name, `noise.ts` is the world-generation/bootstrap module. It procedurally places static polygon obstacles, picks a spawn point, creates players, and initializes the primary camera/zoom controls.

## Main responsibilities
- Deterministically generate obstacle placement and shape parameters.
- Insert generated `GameObject`s into `staticQuad`.
- Pick a safe player spawn outside generated obstacles.
- Create movable player instances and the primary `Camera`.
- Expose camera zoom helpers used by input code.

## Deterministic RNG / hashing
- `mulberry32(seed)`: local PRNG used for placement randomness (`rand = mulberry32(1337)`).
- `getDet(a, b, c)`: hashes quantized circle data into deterministic shape parameters:
  - `points`: `3..20` polygon vertex count.
  - `bonus`: `-3..2` (used as z-index and brown color index via `browns[bonus + 3]`).

## Obstacle generation
Constants/config:
- `totalCircle = 100`, `GAP = 30`, `MAX_RADIUS = 340`.
- World area is derived from `worldSize` with a `200` margin.
- Grid layout: `GRID_N = ceil(sqrt(totalCircle))`, cell size `cw/ch`.

For each grid cell (until `totalCircle` placed):
1. Compute a jittered candidate center `(x, y)` using `rand()`.
2. Compute max allowed radius from world bounds and distance to already accepted circles (`XC`) minus `GAP`.
3. Skip if radius `< 60`.
4. Accept circle `{c:{x,y}, r:rad}` into `XC` and store its AABB in `avoidBox`.
5. Derive deterministic polygon params with `getDet(...)`.
6. Create a polygon via `drawRandomPolygon(...)` and insert into `staticQuad`.

`console.log("total polygon", poly)` reports how many polygons were actually placed.

## Spawn selection
`spawn` is chosen by:
1. Try up to 500 random points inside margins; accept first point outside every accepted circle (`distSq >= r^2`).
2. Fallback: scan a 100px grid for a point outside circles.
3. Final fallback: `{x: x0, y: y0}`.

## Players and camera bootstrap
- `Player = new player(spawn)` is created and pushed to `movables` (before camera creation).
- A second player is added at `multiplyVector(spawn, 1.3)`.
- Primary camera:
  - `cameraWidth/targetWidth` start at `950`.
  - Height is derived from current window aspect ratio (`getHeight`).
  - `camera['primary'] = new Camera({x: spawn.x - cameraWidth/2, y: spawn.y - height/2}, ...)`.

## Zoom controls
- `zoomCamera(factor, anchor)`: updates target width (clamped `950..1500`) and stores screen anchor.
- `updateCameraZoom()`: eases `cameraWidth` toward `targetWidth` (`diff * 0.18`), calls `camera.primary.updateSize(...)` with the anchor, and clears anchor when close enough.

## Debug helper
`draw(ctx)` (exported for debug use) draws the accepted placement circles (`XC`) in white.
