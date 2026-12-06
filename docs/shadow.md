# Shadow Casting (`src/game/shape/shadow.ts`)

`drawShadow(ctx, o, r, points, debug = false)` computes and fills the shadow/occluded region produced by one polygon when lit from a point light.

It is used by `Light.render()` (`src/game/classes/light.ts`): the light first draws a radial gradient, then switches to `globalCompositeOperation = "destination-out"` and calls `drawShadow(...)`, so the filled shadow region is erased from the light mask.

## Signature
```ts
drawShadow(
  ctx: OffscreenCanvasRenderingContext2D,
  o: Vector2D,      // light origin (world-local to light texture)
  r: number,        // light radius
  points: Polygon,  // occluding polygon (world-local to light texture)
  debug?: boolean
): void
```

## High-level idea
The algorithm finds where polygon edges/vertices intersect the light circle and which polygon vertices are visible/relevant to the light, builds boundary chains for the occluded area, then fills the circle-side region that does **not** contain the light origin.

The result is a filled path made of:
- polygon boundary segments (along the occluder), and
- circle arcs (along the light radius) closing the shadow.

## Key data structures
- `path: Map<Vector2D, Vector2D>`: boundary links discovered during ray/intersection analysis. Keys/values represent points that should connect in the shadow boundary (circle/ray point -> polygon point, or circle point -> circle point across an edge).
- `faceP: Vector2D[]` / `facePSet`: polygon vertices considered relevant/visible-facing candidates (inside radius / participating in boundary).
- `shadowL: Map<Vector2D, Vector2D>`: helper links from polygon vertex to a polygon-edge intersection point (used when projection lands on an edge).
- `wait`: circle-polygon intersection points that could not be linked immediately; later paired by shared polygon edge.
- `pointIndex`: polygon vertex index lookup (`key(p) -> index`) for walking polygon adjacency.

Dedup/identity uses string keys (`${x},${y}`) and, for some intersection pairing, quantized keys (`Math.round(x*1000),...`).

## Utilities inside the module
- `hasLOS(A,B,polygon,exclude?)`: returns `true` if segment `A->B` is not blocked by polygon edges (ignores a hit at `exclude`).
- `createPath(line, o, r)`: builds two closed `Path2D`s (`cw`, `ccw`) from a boundary polyline plus an arc on circle `(o,r)` from line end back to line start.
- `sortByDistance`, `distSq`, local `key()`.

## Case 1: light origin inside polygon
When `pointInPolygon(o, points)` is true:
1. Compute circle-polygon intersections.
2. Special cases with no intersections:
   - if polygon is outside radius (`distSq(points[1], o) > rSq`) return.
   - otherwise fill the full circle and subtract polygon using `evenodd` (circle minus polygon interior).
3. Collect polygon vertices inside radius into `faceP`.
4. For each circle intersection (`cp` with edge endpoints `A,B`):
   - if `A` is inside radius: `path.set(cp, A)`
   - else if `B` is inside radius: `path.set(cp, B)`
   - else push to `wait`.
5. If `wait` has an even count, pair points that belong to the same polygon edge and link them (`path.set(prev, pt)`).

## Case 2: light origin outside polygon
For each polygon vertex `p` inside light radius:
1. Cast a radial direction `o -> p` to the light boundary (`end`) and a far ray (`ray`).
2. If `hasLOS(o, ray, points, p)` is true (vertex visible along this radial direction):
   - record `path.set(end, p)` (circle boundary -> vertex), add `p` to `faceP`, count as LOS.
3. If not directly visible, probe with nudged samples:
   - `nudgedToRay` (slightly from `p` toward ray): if outside polygon, intersect `p->ray` and `p->o` against polygon edges. This handles cases where the ray grazes/enters polygon structure; it may create `path`/`shadowL` links from edge intersections to visible vertices or fallback to circle `end`.
   - `nudgedToO` (slightly from `p` toward origin): if outside polygon and no segment intersection back to origin, treat `p` as a facing boundary vertex; if it has a `shadowL` link, connect `p -> shadowL(p)`.

After vertex pass:
- If fewer than 2 LOS vertices were found (`los < 2`), inspect `circlePolygonIntersect(o, r, points)`:
  - skip intersections whose point toward origin is inside polygon or blocked.
  - if an edge endpoint (`A`/`B`) is inside radius, link circle intersection to that endpoint (or to a nearer `shadowL` point if present).
  - otherwise push to `wait`.
- Pair remaining `wait` points by shared edge (same as Case 1).

## Boundary chain assembly
If only one `path` entry exists, it fills directly with `createPath` and chooses `cw`/`ccw` so the filled side does not contain `o`.

For multiple entries, the code assembles chains (`pathFin`):

- `getNeighbor(p)` tries to continue a chain along polygon adjacency:
  - only for points inside radius.
  - checks previous/next polygon vertices.
  - prefers unvisited, non-`shadowL` candidates that are in `facePSet`.
  - when two candidates remain, picks the one on the same side as `o` relative to the local edge direction (cross-product test).
- Main loop:
  1. Start a chain from an unused `path` map entry (`end -> p`), or merge that entry into an existing chain when possible.
  2. Extend chain tail by following `path` mappings, then `shadowL` mappings, then polygon neighbors (`getNeighbor`).
  3. If extension fails, attempt to merge the chain with an existing chain endpoint.
  4. If still not mergeable, mark the endpoint in `pathPoints` and start a new chain.

### Pairing leftover polygon endpoints
If `pathPoints` has an even non-zero count:
- sort points by polygon index,
- split at the largest polygon-index gap (to form natural pairs),
- for each pair, walk polygon vertices between them to build a polygon-edge chain,
- merge that chain into existing `pathFin` fragments (or splice into the same fragment).

## Final fill
For each assembled chain:
- `createPath(line, o, r)` creates circle-closed candidates (`cw`, `ccw`).
- The algorithm fills the one where `ctx.isPointInPath(cw, o.x, o.y)` is falsey in effect:
  ```ts
  ctx.fill(ctx.isPointInPath(cw, o.x, o.y) ? ccw : cw)
  ```
  i.e. it selects the side that does **not** contain the light origin (the shadow region).

In debug mode (`debug=true`), it also draws chain endpoints/markers and uses a dark fill color.

## Notes / assumptions visible in code
- Polygon must have at least 3 points.
- Intersection deduplication uses rounded coordinate keys (`*1000`).
- Some ray checks extend using `window.innerWidth` as a far distance.
- The algorithm is specialized for 2D point-light visibility against simple polygon input and is tuned by geometric heuristics/nudges (`EPS`, small lerp offsets).
