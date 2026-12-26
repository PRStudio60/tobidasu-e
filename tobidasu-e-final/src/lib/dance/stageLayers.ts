import { createCanvas, getContext } from "@/lib/image/loadImage";
import { createGlowSprite } from "./particles";

/** 傾けたときに端が見えないよう、背景は画面より少し大きく描く。 */
const OVERSCAN = 44;
const BULB_COLORS = ["#ffc93c", "#ff6b52", "#6fd6a8", "#fff0c2"];

interface Layer {
  canvas: HTMLCanvasElement;
  /** 傾きに対する動きの大きさ(px)。手前ほど大きい。 */
  parallax: number;
}

/** 切り絵を重ねた冬の夜の舞台。サイズが変わったときだけ描き直す。 */
export class StageLayers {
  private layers: Layer[] = [];
  private departing: Layer | null = null;
  private readonly glows = BULB_COLORS.map(createGlowSprite);

  constructor(
    private readonly width: number,
    private readonly height: number,
    private readonly floorY: number,
    private readonly pixelRatio: number,
  ) {
    this.layers = [
      { canvas: this.paint((c) => this.paintSky(c)), parallax: 3 },
      { canvas: this.paint((c) => this.paintHill(c, "#1c5a5c", 0.3, 0.1, 21)), parallax: 9 },
      { canvas: this.paint((c) => this.paintTrees(c)), parallax: 18 },
      { canvas: this.paint((c) => this.paintFloor(c)), parallax: 4 },
    ];
  }

  /** 空と遠くの山。shiftY は床が下がった分で、空は上に隙間ができないよう動かさない。 */
  drawBackdrop(context: CanvasRenderingContext2D, tiltX: number, tiltY: number, shiftY: number): void {
    this.drawLayers(context, this.layers.slice(0, 1), tiltX, tiltY);
    context.save();
    context.translate(0, shiftY);
    this.drawLayers(context, this.layers.slice(1, 2), tiltX, tiltY);
    context.restore();
  }

  /** 木と、絵本の置かれた床。 */
  drawScenery(context: CanvasRenderingContext2D, tiltX: number, tiltY: number): void {
    this.drawLayers(context, this.layers.slice(2), tiltX, tiltY);
  }

  /**
   * おさんぽに出て左へ流れていく舞台。右端をぼかして、続きの道となじませる。
   * camera は進んだ画面数。端が画面に入るまでに、ぼかした絵へ入れ替える。
   */
  drawDeparting(context: CanvasRenderingContext2D, camera: number, tiltX: number, tiltY: number): void {
    this.departing ??= { canvas: this.paintDeparting(), parallax: 4 };
    this.drawLayers(context, [this.departing], tiltX, tiltY);
    const sharp = 1 - camera / 0.1;
    if (sharp <= 0) return;
    context.save();
    context.globalAlpha = sharp;
    this.drawLayers(context, this.layers.slice(2), tiltX, tiltY);
    context.restore();
  }

  /** 木が床から透けないよう、1枚に重ねてから右端をぼかす。 */
  private paintDeparting(): HTMLCanvasElement {
    const [trees, floor] = this.layers.slice(2);
    const canvas = createCanvas(trees.canvas.width, trees.canvas.height);
    const context = getContext(canvas);
    context.drawImage(trees.canvas, 0, 0);
    context.drawImage(floor.canvas, 0, 0);
    context.globalCompositeOperation = "destination-out";
    const fade = context.createLinearGradient(canvas.width * 0.76, 0, canvas.width * 0.98, 0);
    fade.addColorStop(0, "rgba(0, 0, 0, 0)");
    fade.addColorStop(1, "rgba(0, 0, 0, 1)");
    context.fillStyle = fade;
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
  }

  private drawLayers(
    context: CanvasRenderingContext2D,
    layers: readonly Layer[],
    tiltX: number,
    tiltY: number,
  ): void {
    for (const { canvas, parallax } of layers) {
      context.drawImage(
        canvas,
        -OVERSCAN - tiltX * parallax,
        -OVERSCAN + tiltY * parallax * 0.5,
        this.width + OVERSCAN * 2,
        this.height + OVERSCAN * 2,
      );
    }
  }

  /** 上部の電球かざり。拍に合わせて交互に光る。 */
  drawLights(context: CanvasRenderingContext2D, beat: number, tiltX: number, top: number): void {
    const count = Math.max(7, Math.round(this.width / 52));
    const shift = -tiltX * 22;
    const sagAt = (t: number) => top + Math.sin(((t * 2) % 1) * Math.PI) * 26;
    context.save();
    context.strokeStyle = "#0a2024";
    context.lineWidth = 2;
    context.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const x = -30 + t * (this.width + 60) + shift;
      if (i === 0) context.moveTo(x, sagAt(t));
      else context.lineTo(x, sagAt(t));
    }
    context.stroke();
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const x = -30 + t * (this.width + 60) + shift;
      const y = sagAt(t) + 9;
      const color = i % BULB_COLORS.length;
      const pulse = 0.5 + 0.5 * Math.cos(Math.PI * (beat + (i % 2)));
      context.globalAlpha = 0.25 + 0.6 * pulse;
      const glow = 40 + pulse * 22;
      context.drawImage(this.glows[color], x - glow / 2, y - glow / 2, glow, glow);
      context.globalAlpha = 1;
      context.fillStyle = BULB_COLORS[color];
      context.beginPath();
      context.ellipse(x, y, 5, 7, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  private paint(draw: (context: CanvasRenderingContext2D) => void): HTMLCanvasElement {
    const ratio = this.pixelRatio;
    const canvas = createCanvas((this.width + OVERSCAN * 2) * ratio, (this.height + OVERSCAN * 2) * ratio);
    const context = getContext(canvas);
    context.scale(ratio, ratio);
    context.translate(OVERSCAN, OVERSCAN);
    draw(context);
    return canvas;
  }

  private paintSky(context: CanvasRenderingContext2D): void {
    const random = seededRandom(11);
    const gradient = context.createLinearGradient(0, 0, 0, this.floorY);
    gradient.addColorStop(0, "#0c2a33");
    gradient.addColorStop(0.55, "#17505a");
    gradient.addColorStop(1, "#3b8583");
    context.fillStyle = gradient;
    context.fillRect(-OVERSCAN, -OVERSCAN, this.width + OVERSCAN * 2, this.height + OVERSCAN * 2);
    context.fillStyle = "#fff6d8";
    for (let i = 0; i < 60; i++) {
      context.globalAlpha = 0.25 + random() * 0.6;
      const size = 0.7 + random() * 1.3;
      context.beginPath();
      context.arc(random() * this.width, random() * this.floorY * 0.75, size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  /** 切り絵らしく、上の縁に落ち影をつけて塗る。 */
  private fillPaper(context: CanvasRenderingContext2D, color: string): void {
    context.save();
    context.shadowColor = "rgba(4, 20, 24, 0.45)";
    context.shadowBlur = 14 * this.pixelRatio;
    context.shadowOffsetY = -2 * this.pixelRatio;
    context.fillStyle = color;
    context.fill();
    context.restore();
  }

  private paintHill(
    context: CanvasRenderingContext2D,
    color: string,
    rise: number,
    roughness: number,
    seed: number,
  ): void {
    const random = seededRandom(seed);
    const phase = random() * 6;
    const bottom = this.height + OVERSCAN;
    context.beginPath();
    context.moveTo(-OVERSCAN, bottom);
    for (let x = -OVERSCAN; x <= this.width + OVERSCAN; x += 6) {
      const t = x / Math.max(320, this.width * 0.8);
      const y = this.floorY * (1 - rise * 0.7 - roughness * Math.sin(t * 5 + phase) - 0.03 * Math.sin(t * 13));
      context.lineTo(x, y);
    }
    context.lineTo(this.width + OVERSCAN, bottom);
    context.closePath();
    this.fillPaper(context, color);
  }

  private paintTrees(context: CanvasRenderingContext2D): void {
    const random = seededRandom(5);
    const spacing = 44;
    for (let x = -OVERSCAN; x < this.width + OVERSCAN; x += spacing * (0.7 + random() * 0.7)) {
      // 主役のうしろを空けるため、端ほど背を高くする
      const side = Math.min(1, Math.abs(x - this.width / 2) / (this.width / 2));
      const treeHeight = this.floorY * (0.1 + side * 0.24 + random() * 0.07);
      this.paintTree(context, x, this.floorY + 14, treeHeight, random() < 0.5 ? "#0f4043" : "#15504c");
    }
  }

  private paintTree(
    context: CanvasRenderingContext2D,
    x: number,
    bottom: number,
    height: number,
    color: string,
  ): void {
    const halfWidth = height * 0.34;
    context.beginPath();
    context.moveTo(x, bottom - height);
    for (const direction of [1, -1]) {
      const levels = direction === 1 ? [1, 2, 3] : [3, 2, 1];
      for (const level of levels) {
        const y = bottom - height * (1 - level / 3);
        const outer = x + direction * halfWidth * (0.4 + level * 0.2);
        const inner = x + direction * halfWidth * (level * 0.2);
        if (direction === 1) {
          context.lineTo(outer, y);
          if (level < 3) context.lineTo(inner, y);
        } else {
          if (level < 3) context.lineTo(inner, y);
          context.lineTo(outer, y);
        }
      }
    }
    context.closePath();
    this.fillPaper(context, color);
  }

  /** 雪の地面と、その上に開いた絵本。絵は本の折り目に立つ。 */
  private paintFloor(context: CanvasRenderingContext2D): void {
    const { width, height, floorY } = this;
    const center = width / 2;
    context.beginPath();
    context.moveTo(-OVERSCAN, height + OVERSCAN);
    context.lineTo(-OVERSCAN, floorY - 14);
    context.quadraticCurveTo(center, floorY - 58, width + OVERSCAN, floorY - 14);
    context.lineTo(width + OVERSCAN, height + OVERSCAN);
    context.closePath();
    const snow = context.createLinearGradient(0, floorY - 50, 0, height);
    snow.addColorStop(0, "#d9efec");
    snow.addColorStop(0.35, "#a9d3d1");
    snow.addColorStop(1, "#3f7f82");
    context.fillStyle = snow;
    context.fill();

    const halfBack = Math.min(width * 0.36, 210);
    const halfFront = halfBack * 1.22;
    const back = floorY - 26;
    const front = floorY + Math.min(62, (height - floorY) * 0.4);
    const page = (side: 1 | -1) => {
      context.beginPath();
      context.moveTo(center, back + 5);
      context.quadraticCurveTo(center + side * halfBack * 0.5, back - 9, center + side * halfBack, back);
      context.lineTo(center + side * halfFront, front);
      context.quadraticCurveTo(center + side * halfFront * 0.5, front - 13, center, front + 6);
      context.closePath();
    };
    context.save();
    context.translate(0, 9);
    for (const side of [1, -1] as const) {
      page(side);
      context.shadowColor = "rgba(6, 34, 38, 0.5)";
      context.shadowBlur = 18 * this.pixelRatio;
      context.shadowOffsetY = 8 * this.pixelRatio;
      context.fillStyle = "#d8402f";
      context.fill();
    }
    context.restore();
    for (const side of [1, -1] as const) {
      page(side);
      const paper = context.createLinearGradient(center, 0, center + side * halfFront, 0);
      paper.addColorStop(0, "#dcccab");
      paper.addColorStop(0.16, "#fbf2dd");
      paper.addColorStop(1, "#fff9ea");
      context.fillStyle = paper;
      context.fill();
    }
  }
}

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
