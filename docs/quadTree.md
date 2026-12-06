# QuadTree (`src/game/classes/QuadTree.ts`)

`Quad<T>` is a generic axis-aligned quadtree used for spatial indexing of entities/objects that expose a bounding box.

## Type / structure
```ts
class Quad<T extends { boundingBox: () => { v1: Vector2D, v2: Vector2D } }>
```

Fields:
- `entity: T[]` – items stored in this node (leaf items or items that don't fit a child).
- `boundingBox` – node region (`v1` min, `v2` max).
- `mid` – midpoint of the node.
- `cap` – max items before subdivision (default `CAPACITY = 64`).
- `Iquad..IVquad` – child quadrants (or `null` when leaf).

Quadrant layout (by midpoint):
- `I`: bottom-right/top-right in this coordinate system (`x >= mid.x && y >= mid.y`) -> `{v1: mid, v2: boundingBox.v2}`
- `II`: left/bottom side (`x < mid.x && y >= mid.y`)
- `III`: top-left (`x < mid.x && y < mid.y`) -> `{v1: boundingBox.v1, v2: mid}`
- `IV`: right/top side (`x >= mid.x && y < mid.y`)

## Core behavior

### `insert(obj)`
- If subdivided:
  - computes `objBox = obj.boundingBox()`.
  - inserts into a child only if the child fully `contains(objBox)`.
  - if it doesn't fit any child fully, stores in current node's `entity` list.
- If leaf and under capacity: push into `entity`.
- If leaf and full:
  - subdivide into 4 children.
  - reinsert existing node items (`copy`), then insert the new object.

This means oversized/straddling objects can live in internal nodes.

### `getLeafQuad(v, result = new Set<T>())`
- Adds current node entities to `result`.
- Descends into the quadrant containing point `v` when subdivided.
- Returns the accumulated `Set`.
- Useful for point-based queries (e.g. player/nav lookup), but note it returns items from ancestor nodes on the path too.

### `getBB(box, result = new Set<T>())`
- Returns early if node does not `overlaps(box)`.
- Adds entities whose own bbox intersects query box (`Entity.isRender(obj.boundingBox(), box)`).
- Recurses into children.
- Returns a `Set<T>` (dedupes shared references).

### `forEachBB(box, fn)`
- Allocation-light alternative to `getBB`.
- Visits overlapping entities and calls `fn(obj)`.
- If `fn` returns `false`, traversal stops early and method returns `true` (found/aborted).
- Returns `false` when traversal completes without early abort.

### `getAll(result = new Set<T>())`
- Collects all entities in this node and descendants.

### `remove(obj)`
- Removes by identity from current node array if found.
- If not found and subdivided, routes removal to the child that fully contains the object's bbox.
- Returns `true` if removed, else `false`.
- Note: objects stored in an internal node because they straddle children are removed from that internal node directly.

### `clear()`
- Clears entities and drops child references.

### `drawDebug(ctx, transform, depth = 0)`
- Draws this node's bounds using `transform(boundingBox)` (world->screen/camera transform).
- Colors by depth (`hsl(...)`) and recurses into children.

## Internal geometry helpers
- `contains(box)`: full containment test (box entirely inside node).
- `overlaps(box)`: AABB overlap test.

## Usage in this codebase
- `staticQuad: Quad<GameObject>` (`setup.ts`, cap 20) stores static world objects.
- `triQuad: Quad<tri>` (`setup.ts`, cap 60) stores navmesh triangles.
- Camera/light/pathing use `getBB`/`getLeafQuad`/`forEachBB` for visibility, collision, and nav lookup.
