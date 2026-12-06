# Path Tuning (`src/game/tunePath.ts`)

`tuneingPath(source, target, portals, offset = 0)` converts a navmesh portal corridor into a smoothed world path with clearance from portal corners. It is used after `A*` returns portal edges.

## Purpose
- Input: start point, target point, and portal edges (`[left,right][]`) from triangle-nav pathfinding.
- Output: a `Vector2D[]` path that follows the corridor while keeping distance (`offset`) from corner points.
- Also emits debug lines to `camera.primary.debugLine` (dev-visible path/debug visualization).

## Signature / data
```ts
tuneingPath(source: Vector2D, target: Vector2D, portals: [Vector2D, Vector2D][], offset = 0): Vector2D[]
```
- Returns `[source, target]` when there are no portals.
- Mutates `portals` by pushing `[target, target]` as a terminal portal.

## Algorithm overview
The function performs a funnel-like pass while tracking:
- `apex`: current path origin for visibility checks.
- `leftIdx` / `rightIdx`: active portal edge indices.

For each next portal `(pL, pR)`:
1. **Tighten right side**: if `pR` is left of `apex -> right` (cross <= 0):
   - if `pR` is still right of `apex -> left` (or same as apex), accept it (`rightIdx = i`).
   - otherwise the funnel crossed on the right: emit a corner path around the **left portal point**.
2. **Tighten left side**: if `pL` is right of `apex -> left` (cross >= 0):
   - if `pL` is still left of `apex -> right` (or same as apex), accept it (`leftIdx = i`).
   - otherwise the funnel crossed on the left: emit a corner path around the **right portal point**.

After the loop, it appends `target`.

## Corner offsetting
When the funnel collapses, the code creates offset points instead of turning exactly on the portal vertex:

- Builds a perpendicular offset point (`perp`) from the last emitted path point toward the corner, sized by `offset`.
- Builds an edge-offset point (`edgeOffset`) along the portal edge by `offset`.
- Uses cross/dot tests to detect if the turn requires intermediate quarter-turn points.
- If needed, inserts intermediate points by rotating `perp` around the corner point in 90° steps (`Math.PI/2`) until reaching the edge offset.
- Pushes debug lines for generated corner segments/points.
- Resets `apex` and restarts scanning from the corner index (`i = leftIdx/rightIdx + 1`).

The left-collapse and right-collapse branches mirror each other (opposite perpendicular direction and rotation sign).

## Helpers / dependencies
- `rotatePoint(point, center, angle)`: rotates a point around `center`.
- Geometry utilities from `utils.ts`: `cross`, `dot`, `normalizeVector`, `multiplyVector`, `addVectors`, `subtractVectors`, `samePoint`.
- `camera.primary.debugLine.push(...)` for debug visualization.

## Notes
- The function name is `tuneingPath` (spelling as in code).
- It assumes portal points are valid corridor edges from `dijkstra`.
- `offset` is typically based on player/body size (caller passes `player.maxSize * 2`).
- Because it pushes to `portals`, callers should pass an array they don't mind being mutated.  
