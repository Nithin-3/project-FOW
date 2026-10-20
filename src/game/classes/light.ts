import { drawShadow } from "../shape/shadow";
import type { Vector2D } from "../types";
import { Entity } from "./Entity";
import { staticQuad } from "../init";


export class Light extends Entity {
	private _radius: number;
	texture: OffscreenCanvas;
	ctx: OffscreenCanvasRenderingContext2D;
	constructor(radius: number) {
		super()
		const width = Math.max(22, radius) * 2
		this.texture = new OffscreenCanvas(width, width);
		this.ctx = this.texture.getContext('2d')!;
		this._radius = width / 2;
	}

	get radius(): number { return this._radius }
	set radius(value: number) {
		this._radius = Math.max(22, value);
		const width = this._radius * 2;
		this.texture.width = width;
		this.texture.height = width;
		this._boundingBox = {
			v1: { x: Infinity, y: Infinity },
			v2: { x: -Infinity, y: -Infinity },
		};
	}

	worldBox(loc: Vector2D) {
		return {
			v1: { x: loc.x - this.radius, y: loc.y - this.radius },
			v2: { x: loc.x + this.radius, y: loc.y + this.radius },
		};
	}


	render(loc: Vector2D, zIndex: number) {
		const box = this.worldBox(loc);
		this._boundingBox = box;
		const center = { x: this.radius, y: this.radius };

		this.ctx.clearRect(0, 0, this.texture.width, this.texture.height);

		const r = this.radius - 11;
		const gradient = this.ctx.createRadialGradient(center.x, center.y, 0, center.x, center.y, r);
		gradient.addColorStop(0, "rgba(255,255,255,1)");
		gradient.addColorStop(0.3, "rgba(255,255,255,0.85)");
		gradient.addColorStop(1, "rgba(255,255,255,0)");
		this.ctx.beginPath();
		this.ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
		this.ctx.fillStyle = gradient;
		this.ctx.fill();

		this.ctx.globalCompositeOperation = "destination-out";
		staticQuad.getBB(box).forEach(o => {
			if (o.zIndex < zIndex) return;
			const obBox = o.boundingBox();
			const origin = { x: obBox.v1.x - loc.x + this.radius, y: obBox.v1.y - loc.y + this.radius };
			const end = { x: obBox.v2.x - loc.x + this.radius, y: obBox.v2.y - loc.y + this.radius };
			drawShadow(this.ctx, center, this.radius, o.localPoints(origin, end));
		});
		this.ctx.globalCompositeOperation = "source-over";
	}


}
