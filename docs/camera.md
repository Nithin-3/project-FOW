# Camera and A* Pathfinding

## `src/game/classes/camera.ts` (`Camera`)

`Camera extends Entity` and represents a world-space viewport that composites the frame into an offscreen texture.

### State / layers
- **Viewport**: `loc` (top-left world position), `cam.width/cam.height` (world units visible).
- **Screen scale**: `_scaleX/_scaleY` map world units to screen pixels; updated from `window.innerWidth/innerHeight`.
- **Layers (OffscreenCanvas)**:
  - `_texture` (`ctx`): final composited output returned by `texture`.
  - `movementLayer` (`movementCtx`): movable entities (player, etc.).
  - `fogMask` (`maskCtx`) + `fogLayer` (`fogCtx`): fog-of-war/light mask composition.
  - `debugLayer` (`debugCtx`, dev only): temporary debug lines.
- **Dirty tracking**: `draw` / `stateChanged`. `get texture` returns the composed texture and clears the dirty flag.
- **Movement cache**: `shanMogh: Map<entityId, [origin, w, h, rotation]>` stores the last drawn rect per movable so it can be cleared precisely.

### Position / sizing
- `set position(v)`: clamps camera to `worldSize`, updates `_boundingBox`, re-renders all `movables` into the movement layer via `updateMovement`, marks dirty.
- `_ensureScale(screenW, screenH)`: on window size change, recomputes camera height from aspect ratio and calls `updateSize`.
- `updateSize(width, height, anchor?)`: optionally keeps a screen `anchor` fixed on the same world point during zoom/resize; resizes all canvases, updates scale/bounds, refreshes movables, marks dirty.

### Coordinate transforms
- `world2screen(v)`: `(v - loc) * scale`
- `screen2world(v)`: `(v / scale) + loc`

### Movement rendering
- `updateMovement(entity)`: skips (and clears) if the entity bbox is not visible. Otherwise clears the entity's previous cached rect from `movementLayer` (handles rotated rects by rotating the clear around the rect center), computes the new screen-local bbox (`entity.boundingBox() - loc`), stores it in `shanMogh`, then draws the entity. Rotated entities (`rotation !== 0`) are drawn with canvas rotate/translate. Marks dirty.
- `clearMovement(entityID)`: clears the cached rect and removes the cache entry.

### Frame composition (`render()`)
1. Bail if `staticTexture` is not ready.
2. Clear main texture.
3. Blit the visible slice of `staticTexture` (world static render, offset by `info.offsetX/Y`) onto the main texture.
4. Blit `movementLayer`.
5. Build light mask (`fogMask`): clear, set `globalCompositeOperation = "lighter"`, then for each movable that is a `Light` or has a `.shadow instanceof Light`, draw its light texture at camera-local position (skipping if fully offscreen).
6. Build fog (`fogLayer`): fill with `rgba(0,0,0,0.8)`, then `destination-out` + draw `fogMask` to punch visible areas.
7. Blit fog layer onto the main texture.
8. Dev only: redraw `debugLayer` with lines from `debugLine` (kept for 10s, colored), then blit it.

### Notes
- `debugLine.push` is wrapped so debug lines are only stored in `import.meta.env.DEV`.
- Fog visibility depends on movable light objects (`Light` / `player.shadow`), not on camera logic itself.
- `Camera` is constructed in `src/game/noise.ts` as `camera.primary` and sized from the spawn/camera width logic there.

## `src/game/A*.ts` (bidirectional path search)

`dijkstra(from, to, source, target)` finds a path across the triangle navmesh (`tri` nodes) and returns portal edges as `[Vector2D, Vector2D][]`.

### Inputs / output
- `from`, `to`: start/end navmesh triangles (`tri`).
- `source`, `target`: exact world points (used for heuristics/orientation).
- Returns:
  - `[]` when `from === to`.
  - A list of portal edges forming the corridor, built by `buildPath`.
  - Throws `"unreachable path"` if frontiers exhaust without meeting.

### Data model
- Uses node fields on `tri`: `COST_F/B`, `DIST_F/B`, `PRIORITY_F/B`, `FROM_F/B`, `EDGE_F/B`, `timeStamp_F/B`.
- `pathId = Uid.next()` stamps nodes visited in the current search, avoiding global resets.
- Two `ordQue` instances (`fQue`, `bQue`) store frontier entries `{node, cost, dist, visitor}`.

### Queue (`src/game/classes/orderedQueue.ts`)
- `insert(node, cost, dist, visitor)`: computes priority `cost + dist`; rejects if the node already has the same timestamp and no better priority. Stores priority on the node (`PRIORITY_F/B`), pushes the entry, sorts the queue ascending by priority, returns whether inserted.
- `pop()`: `shift()` (lowest-priority entry).
- This is a simple sorted-array queue (not a binary heap).

### Search loop
- Seed both ends with cost `0` and dist = squared distance to the opposite goal; push into queues.
- While either frontier has entries:
  1. Pop forward/backward current entries.
  2. If either popped node has both timestamps equal to `pathId`, frontiers met -> `buildPath(meet)`.
  3. Expand forward (`travel(..., "FROM_F", "EDGE_F", ..., target, source, fQue)`) and backward (`travel(..., "FROM_B", "EDGE_B", ..., source, target, bQue)`).

### Expansion (`travel`)
For each neighbor of the current node:
- Skip missing neighbor or the node we came from.
- `newCost = current.cost + neighborEdge.dist`.
- Skip if the neighbor was already visited this `pathId` with `<= newCost`.
- Choose a `visitor` point among `nxt.vertex` and `nxt.center` that minimizes perpendicular deviation from the line (`current.visitor -> TARGET`) using `crossProduct` magnitude.
- Compute heuristic-like `newDist`:
  - `distSq(bestPoint, TARGET) * (1 + bestDist) * (1 + abs(cross(strictLine, SOURCE-bestPoint)))`
  - This biases toward target proximity while penalizing drift from the direct source-target corridor.
- Insert into the queue; on success update node cost/dist/from/timestamp/edge.
- Edge is `orientEdge(neighbor.edge, directionToNextCenter)`; backward edges are reversed so portal orientation stays consistent for path reconstruction.

### Edge orientation (`orientEdge`)
Orders an edge's two points relative to a travel direction using 2D cross products (y-down coordinate convention noted in code: `cross < 0` = left, `> 0` = right).

### Path reconstruction (`buildPath`)
- Walk `FROM_F/EDGE_F` from the meeting node to the start, collecting forward portal edges.
- Walk `FROM_B/EDGE_B` from the meeting node to the end, collecting backward portal edges.
- Reverse the forward list and concatenate: `[...pathF.reverse(), ...pathB]`.

### How it's used
`player.findPath(to)` (`src/game/classes/player.ts`) locates source/target triangles in `triQuad`, runs `dijkstra(...)`, then passes the resulting portals to `tuneingPath(...)` (`src/game/tunePath.ts`) for portal/path smoothing with body offset.
