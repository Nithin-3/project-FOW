import { triangulate } from "./navigationMesh";
import { vectorLerp } from "./utils";
import { hud, screenWorld, worldSize, info, staticQuad, triQuad } from "./setup";
import "./noise";
import type { Polygon, Vector2D } from "./types";
import type { tri } from "./classes/triangle";
import { cave } from "./cave";


const staticTexture = new OffscreenCanvas(info.width, info.height) as OffscreenCanvas & { info: typeof info };
staticTexture.info = info;
const ctx = staticTexture.getContext("2d")!;


const staticObj = [...staticQuad.getAll()].sort((a, b) => a.zIndex - b.zIndex);
const worldRect: Polygon = [worldSize.v1, { x: worldSize.v1.x, y: worldSize.v2.y }, worldSize.v2, { x: worldSize.v2.x, y: worldSize.v1.y },];
const allDoors: Vector2D[] = staticObj.flatMap(o => o.door ?? []);
triangulate(worldRect, allDoors, triQuad, staticObj.map(o => o.points));

// function loadImage(src: string): Promise<HTMLImageElement> {
// 	return new Promise((resolve, reject) => {
// 		const img = new Image();
// 		img.onload = () => resolve(img);
// 		img.onerror = reject;
// 		img.src = src;
// 	});
// }
//
// function repeatTexture(ctx: OffscreenCanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, width: number, height: number,) {
// 	const tileW = img.width;
// 	const tileH = img.height;
// 	let step = 0;
// 	for (let py = y; py < y + height; py += tileH)
// 		for (let px = x; px < x + width; px += tileW) {
// 			ctx.save();
// 			ctx.strokeStyle = "red"
// 			ctx.translate(px + tileW / 2, py + tileH / 2);
// 			// ctx.rotate((step * Math.PI) / 2);
// 			ctx.drawImage(img, -tileW / 2, -tileH / 2, tileW, tileH);
// 			// ctx.strokeRect(-tileW / 2, -tileH / 2, tileW, tileH);
// 			// ctx.moveTo(0, 0);
// 			// ctx.lineTo(0, -tileH / 2)
// 			ctx.stroke();
// 			ctx.restore();
// 			step++;
// 		}
// }

// const grass = await loadImage("Seamless Teal Nebula Starfield.png");
// repeatTexture(ctx, grass, 0, 0, staticTexture.width, staticTexture.height);

let seed = 1.001;
ctx.translate(info.offsetX, info.offsetY);
const gridW = 100;
const gridH = 100;
ctx.fillStyle = "#ffa300"
ctx.fillRect(-info.offsetX, -info.offsetY, staticTexture.width, staticTexture.height)
console.time("bg")
await cave(ctx, { h: gridH, w: gridW }, -info.offsetX, -info.offsetY, staticTexture.width, staticTexture.height, "#00fa5f", seed)
console.timeEnd("bg")


// setInterval(async () => {
//
// 	console.time("bg")
// 	await cave(ctx, { h: gridH, w: gridW }, -info.offsetX, -info.offsetY, staticTexture.width, staticTexture.height, "#00fa5f", seed)
// 	console.timeEnd("bg")
// 	camera.primary.stateChanged = true
// 	seed += 0.001
// }, 5000)

for (const o of staticObj) {
	const { v1, v2 } = o.boundingBox()
	o.render(ctx, v1, v2)
	if (o.door?.length) {
		const dupDoor = [...o.door]
		const inside = [...staticQuad.getBB(o.boundingBox())].filter(inner => o.zIndex < inner.zIndex);
		const triangles = triangulate(o.points, allDoors, triQuad, inside.map(inner => inner.points))
		for (let i = 0; i < triangles.length; i++) {
			let candidates: Set<tri> | null = null;
			for (let d = dupDoor.length - 2; d >= 0; d -= 2) {
				if (triangles[i].hasEdge(dupDoor[d], dupDoor[d + 1])) {
					if (!candidates) { const { v1, v2 } = triangles[i].boundingBox(); candidates = triQuad.getBB({ v1: vectorLerp(v1, v2, -0.1), v2: vectorLerp(v2, v1, -0.1) }); }
					for (const t of candidates) {
						if (t.hasEdge(dupDoor[d], dupDoor[d + 1]) && t !== triangles[i]) {
							if (t.insert(triangles[i])) { dupDoor.splice(d, 2); break; }
						}
					}
				}
			}
		}
		if (dupDoor.length === o.door.length) {
			for (let j = 0; j < triangles.length; j++)
				triQuad.remove(triangles[j])
		}
	}
}

// ctx.beginPath()
// ctx.lineWidth = 20
// ctx.rect(worldSize.v1.x, worldSize.v1.y, info.width, info.height)
// ctx.strokeStyle = "#663399"
// ctx.stroke()




// draw(ctx)


// ctx.lineWidth = 2;
// ctx.strokeStyle = "cyan";
// for (const poly of triQuad.getAll()) {
// 	for (const edge of poly.collitionEdge) {
// 		ctx.beginPath();
// 		ctx.moveTo(edge[0].x, edge[0].y);
// 		ctx.lineTo(edge[1].x, edge[1].y);
// 		ctx.stroke();
//
// 	}
//
// }



// const drawArrow = (ctx: OffscreenCanvasRenderingContext2D, from: Vector2D, to: Vector2D, size = 5) => {
// 	const angle = Math.atan2(to.y - from.y, to.x - from.x);
// 	ctx.beginPath();
// 	ctx.moveTo(from.x, from.y);
// 	ctx.lineTo(to.x, to.y);
// 	ctx.stroke();
// 	ctx.beginPath();
// 	ctx.moveTo(to.x, to.y);
// 	ctx.lineTo(to.x - size * Math.cos(angle - Math.PI / 6), to.y - size * Math.sin(angle - Math.PI / 6));
// 	ctx.lineTo(to.x - size * Math.cos(angle + Math.PI / 6), to.y - size * Math.sin(angle + Math.PI / 6));
// 	ctx.closePath();
// 	ctx.fill();
// };

// ctx.lineWidth = 1;
// ctx.strokeStyle = "cyan";
// ctx.fillStyle = "rgba(255, 127, 255,0.3)";
// for (const poly of triQuad.getAll()) {
// 	// ctx.beginPath();
// 	// ctx.moveTo(poly.vertex[0].x, poly.vertex[0].y);
// 	// for (let i = 1; i < poly.vertex.length; i++)
// 	// 	ctx.lineTo(poly.vertex[i].x, poly.vertex[i].y);
// 	// ctx.closePath();
// 	// ctx.fill();
// 	// ctx.stroke()
// }

// ctx.lineWidth = 1;
// ctx.strokeStyle = "#000000";
// ctx.fillStyle = "#000000";
// for (const tri of triQuad.getAll()) {
// 	for (let n = 0; n < tri.neighbors.length; n++) {
// 		drawArrow(ctx, vectorLerp(tri.neighbors[n].edge[0], tri.neighbors[n].edge[1], 0.5), tri.neighbors[n].neig.center);
// 	}
// }



let edge: number = 0;
function resizeCanvas() {
	hud.width = window.innerWidth;
	hud.height = window.innerHeight;
	screenWorld.width = window.innerWidth;
	screenWorld.height = window.innerHeight;
	edge = Math.min(window.innerWidth, window.innerHeight) * 0.1
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

export { staticQuad, triQuad, staticTexture, edge };
