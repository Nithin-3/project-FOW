# Cave Generation (`src/game/cave.ts`)

`cave.ts` generates a cave-like 2D mask/shape using value noise sampled on a grid, then fills the result into a canvas path. It is used by `init.ts` to paint the world background.

## Exports
- `hash(...nums)`: deterministic numeric hash returning a float in `[0, 1)`.
- `cave(ctx, grid, x, y, width, height, color?, seed?)`: async function that draws cave fill.

## Noise primitives
### `hash(...nums)`
- Starts from FNV-like state (`2166136261`).
- Mixes each integerized input with `Math.imul`/xors.
- Final avalanche mix, then normalized to `[0, 1)` by dividing by `2^32`.

### `valueNoise(x, y)`
- Gets integer cell origin (`x0,y0`) and fractional offsets.
- Applies `smoothstep` to offsets for smooth interpolation.
- Samples four corner hashes:
  - `(x0,y0)`, `(x0+10,y0)`, `(x0,y0+10)`, `(x0+10,y0+10)`
  - (uses `+10` offset for the second corner samples)
- Bilinearly interpolates (`lerp`) top/bottom then vertical.

Helpers:
- `smoothstep(t) = t*t*(3-2*t)`
- `lerp(a,b,t) = a + (b-a)*t`

## `cave(...)` algorithm
Inputs:
- `ctx`: `CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D`
- `grid`: `{ w, h }` cell size
- `x,y,width,height`: area to cover
- `color` (default `#ffff00`)
- `seed` (default `1`, must be `> 0`)

Process:
1. Validates `seed > 0`.
2. Creates a single `Path2D` (`fullPath`) and helper `addPath(...)` to append closed polygons.
3. Iterates grid cell centers over the target area (`px`, `py` stepping by `grid.w/grid.h`).
4. For each cell, computes 4 corners (`p1..p4`) and samples noise values `h1..h4` via `valueNoise(p?.x * seed, p?.y * seed)`.
5. Computes edge intersection points for the threshold contour (`0.5`) using linear interpolation:
   - `lerpEdge(start,end,hStart,hEnd) = vectorLerp(start,end,hEnd/(hStart+hEnd))`
   - edges: top (`p1-p2`), right (`p3-p2`), bottom (`p3-p4`), left (`p1-p4`).
6. Builds a 4-bit case index from corner occupancy (`h > 0.5` -> bit 0/empty in this mapping):
   - `ind = (dot4<<3) | (dot3<<2) | (dot2<<1) | dot1`
7. Uses a marching-squares style `switch(ind)` to add contour polygons/triangles/quads to `fullPath`.
   - Includes ambiguous cases (`5` and `10`) as two separate pieces.
8. After traversal, draws:
   - `ctx.filter = "blur(3px)"`
   - fill `fullPath` with `color`
   - reset filter to `"none"`
9. Logs total grid cells processed.

## Notes / behavior
- The function is `async` but contains no awaited operations.
- It does not clear the target area by default (the clear call is commented out); callers control background clearing.
- `seed` scales sample coordinates, changing noise frequency/pattern.
- The contour threshold is hardcoded at `0.5`.
