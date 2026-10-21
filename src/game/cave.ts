import type { Vector2D } from "./types";
import { vectorLerp } from "./utils";

export const hash = (...nums: number[]): number => {
	let h = 2166136261;

	for (const n of nums) {
		let v = Math.trunc(n);
		h = Math.imul(h ^ v, 16777619);
		h ^= h >>> 13;
	}

	h = Math.imul(h ^ (h >>> 16), 2246822507);
	h = Math.imul(h ^ (h >>> 13), 3266489909);
	h ^= h >>> 16;

	return (h >>> 0) / 4294967295;
};


// function hash2D(x: number, y: number): number {
// 	let n = Math.imul(x, 374761393)
// 		+ Math.imul(y, 668265263);
//
// 	n = Math.imul(n ^ (n >>> 13), 1274126177);
// 	n = (n ^ (n >>> 16)) >>> 0;
//
// 	return n / 4294967295;
// }

function smoothstep(t: number): number {
	return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

function valueNoise(x: number, y: number): number {
	const x0 = Math.floor(x);
	const y0 = Math.floor(y);

	const tx = smoothstep(x - x0);
	const ty = smoothstep(y - y0);

	// Four random corner values
	const a = hash(x0, y0);
	const b = hash(x0 + 10, y0);
	const c = hash(x0, y0 + 10);
	const d = hash(x0 + 10, y0 + 10);

	// Interpolate horizontally
	const top = lerp(a, b, tx);
	const bottom = lerp(c, d, tx);

	// Interpolate vertically
	return lerp(top, bottom, ty);
}



export const cave = async (ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, grid: { h: number; w: number; }, x: number, y: number, width: number, height: number, color = "#ffff00", seed = 1) => {

	if(seed<=0) throw new Error("seed must grater then 0")

	const fullPath = new Path2D();

	const addPath = (...points: Vector2D[]) => {
		if (points.length < 2) return;
		fullPath.moveTo(points[0].x, points[0].y);
		for (let i = 1; i < points.length; i++) {
			fullPath.lineTo(points[i].x, points[i].y);
		}
		fullPath.closePath();
	};

	const lerpEdge = (start: { x: number; y: number }, end: { x: number; y: number }, hStart: number, hEnd: number) => vectorLerp(start, end, hEnd / (hStart + hEnd));

	let griD = 0
	for (let py = y + grid.h / 2; py < y + height; py += grid.h) {
		for (let px = x + grid.w / 2; px < x + width; px += grid.w) {

			// Center: (px, py)

			// Four corner points
			const p1 = { x: px - grid.w / 2, y: py - grid.h / 2 };
			const p2 = { x: px + grid.w / 2, y: py - grid.h / 2 };
			const p3 = { x: px + grid.w / 2, y: py + grid.h / 2 };
			const p4 = { x: px - grid.w / 2, y: py + grid.h / 2 };

			const h1 = valueNoise(p1.x * seed, p1.y * seed);
			const h2 = valueNoise(p2.x * seed, p2.y * seed);
			const h3 = valueNoise(p3.x * seed, p3.y * seed);
			const h4 = valueNoise(p4.x * seed, p4.y * seed);

			// Pre-compute edge intersections with fixed directions (start from p1 or p3)
			const top = lerpEdge(p1, p2, h1, h2);      // p1 -> p2
			const right = lerpEdge(p3, p2, h3, h2);    // p3 -> p2
			const bottom = lerpEdge(p3, p4, h3, h4);   // p3 -> p4
			const left = lerpEdge(p1, p4, h1, h4);     // p1 -> p4

			const dot1 = h1 > 0.5 ? 0 : 1;
			const dot2 = h2 > 0.5 ? 0 : 1;
			const dot3 = h3 > 0.5 ? 0 : 1;
			const dot4 = h4 > 0.5 ? 0 : 1;


			const ind = (dot4 << 3) | (dot3 << 2) | (dot2 << 1) | dot1;

			switch (ind) {
				case 0: break;
				case 1:  // p1
					addPath(top, left, p1); break;
				case 2:  // p2
					addPath(top, right, p2); break;
				case 3:  // p1, p2
					addPath(left, right, p2, p1); break;
				case 4:  // p3
					addPath(right, bottom, p3); break;
				case 5:  // p1, p3 (ambiguous)
					addPath(top, left, p1); addPath(right, bottom, p3); break;
				case 6:  // p2, p3
					addPath(top, bottom, p3, p2); break;
				case 7:  // p1, p2, p3
					addPath(left, p1, p2, p3, bottom); break;
				case 8:  // p4
					addPath(bottom, left, p4); break;
				case 9:  // p1, p4
					addPath(top, bottom, p4, p1); break;
				case 10:  // p2, p4 (ambiguous)
					addPath(top, right, p2); addPath(left, bottom, p4); break;
				case 11:  // p1, p2, p4
					addPath(right, bottom, p4, p1, p2); break;
				case 12:  // p3, p4
					addPath(left, right, p3, p4); break;
				case 13:  // p1, p3, p4
					addPath(top, right, p3, p4, p1); break;
				case 14:  // p2, p3, p4
					addPath(top, left, p4, p3, p2); break;
				case 15:
					addPath(p1, p2, p3, p4); break;
			}
			++griD
		}
	}

	// ctx.clearRect(x, y, width, height);
	ctx.filter = "blur(3px)";
	ctx.fillStyle = color;
	ctx.fill(fullPath);
	ctx.filter = "none";

	console.log("total cave grid", griD,fullPath)
};
