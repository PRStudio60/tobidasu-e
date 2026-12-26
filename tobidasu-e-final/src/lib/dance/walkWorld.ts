import { createCanvas, getContext } from "@/lib/image/loadImage";
import { clamp } from "@/lib/image/pixelMath";
import { createGlowSprite } from "./particles";
import { paintScenery, RAINBOW_COLORS, type SceneryName, type Sprite } from "./scenerySprites";
import type { Rgb, SkyKey, Stops, WalkTheme, Zone } from "./walkThemes";

/**
 * おさんぽの横長マップ。camera は「画面いくつ分進んだか」で、
 * 0 = ダンスの舞台、1〜4 = チェックポイント。色や置くものは WalkTheme で決まる。
 * 地面は1枚の続いた絵、空の色は位置から計算するので、場面の継ぎ目はできない。
 */
export const CHECKPOINT_COUNT = 4;

const SNOW = ["#d9efec", "#a9d3d1", "#3f7f82"] as const;
/** ダンスの舞台の空。ここからテーマの空へ混ざっていく。 */
const STAGE_SKY: SkyKey = { top: [12, 42, 51], bottom: [59, 133, 131] };
/** 手前と奥の景色が、地面(1)に対して流れる速さ。 */
const FAR = 0.3;
const BACK = 0.72;
const FRONT = 1.35;

interface Item {
  sprite: Sprite;
  /** この camera のときに画面中央へ来る。 */
  at: number;
  /** 床からの下端の高さ(px)。正の値で下。 */
  y: number;
  scale: number;
}

export class WalkWorld {
  private readonly ground: HTMLCanvasElement;
  private readonly groundTop: number;
  private readonly sky: readonly SkyKey[];
  private readonly far: Item[] = [];
  private readonly back: Item[] = [];
  private readonly middle: Item[] = [];
  private readonly front: Item[] = [];
  private readonly sprites = new Map<SceneryName, Sprite>();
  private readonly lampGlow = createGlowSprite("#ffdf8a");
  private readonly stars: { x: number; y: number; size: number }[];
  private readonly pixelRatio: number;
  /** 小物の大きさの基準。 */
  private readonly unit: number;

  constructor(
    private readonly width: number,
    private readonly height: number,
    private readonly floorY: number,
    private readonly theme: WalkTheme,
  ) {
    const random = seededRandom(23);
    this.unit = height * 0.1;
    this.sky = [STAGE_SKY, ...theme.sky];
    // 横長なので、端末のCanvas上限とメモリに収まる解像度にする
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2, 7600 / (width * (CHECKPOINT_COUNT + 1)));
    this.groundTop = floorY - 110;
    this.stars = Array.from({ length: 50 }, () => ({
      x: random(),
      y: random() * 0.62,
      size: 0.8 + random() * 1.4,
    }));
    this.ground = this.paintGround();
    this.placeItems(random);
  }

  drawBackdrop(context: CanvasRenderingContext2D, camera: number, tiltX: number): void {
    const { width, height, floorY } = this;
    const index = clamp(Math.floor(camera), 0, this.sky.length - 2);
    const amount = clamp(camera - index, 0, 1);
    const from = this.sky[index];
    const to = this.sky[index + 1];
    const sky = context.createLinearGradient(0, 0, 0, floorY);
    sky.addColorStop(0, mixColor(from.top, to.top, amount));
    sky.addColorStop(1, mixColor(from.bottom, to.bottom, amount));
    context.fillStyle = sky;
    context.fillRect(0, -60, width, height + 120);

    const night = this.nightAt(camera);
    if (night > 0) {
      context.save();
      context.fillStyle = "#fff6d8";
      context.globalAlpha = night * 0.85;
      for (const star of this.stars) {
        context.beginPath();
        context.arc(star.x * width, star.y * floorY, star.size, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }
    this.drawItems(context, this.far, camera, FAR, tiltX);
  }

  /** 奥の木・地面・道ばたの小物。 */
  drawScenery(context: CanvasRenderingContext2D, camera: number, tiltX: number): void {
    this.drawItems(context, this.back, camera, BACK, tiltX);
    context.drawImage(
      this.ground,
      -camera * this.width - tiltX * 4,
      this.groundTop,
      this.width * (CHECKPOINT_COUNT + 1),
      this.height + 60 - this.groundTop,
    );
    this.drawItems(context, this.middle, camera, 1, tiltX);
  }

  /** 夜の暗さと、街灯の明かり。 */
  drawEvening(context: CanvasRenderingContext2D, camera: number): void {
    const night = this.nightAt(camera);
    if (night <= 0) return;
    context.save();
    context.fillStyle = `rgba(12, 34, 62, ${(this.theme.night?.dim ?? 0) * night})`;
    context.fillRect(0, -60, this.width, this.height + 120);
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = 0.85 * night;
    for (const at of this.theme.lamps ?? []) {
      const x = this.width / 2 + (at - camera) * this.width;
      const size = this.unit * 2.4;
      context.drawImage(this.lampGlow, x - size / 2, this.floorY - 26 - this.unit * 2.32 - size / 2, size, size);
    }
    context.restore();
  }

  /** 手前の草花と、降っている雨。beat は雨を動かすための時刻。 */
  drawForeground(context: CanvasRenderingContext2D, camera: number, tiltX: number, beat: number): void {
    this.drawItems(context, this.front, camera, FRONT, tiltX);
    const { rain } = this.theme;
    if (!rain) return;
    const amount = clamp((rain.end - camera) / (rain.end - rain.full), 0, 1) * clamp(camera / 0.8, 0, 1);
    if (amount <= 0) return;
    context.save();
    context.globalAlpha *= amount * 0.6;
    context.strokeStyle = "#eaf6ff";
    context.lineWidth = 2;
    context.lineCap = "round";
    context.beginPath();
    const span = this.height + 60;
    for (const star of this.stars) {
      // 星の位置を、雨粒の出発点としても使う
      const y = (star.y * 1.6 * span + beat * span * 0.55 * (0.8 + star.size * 0.2)) % span;
      const x = (((star.x * this.width - camera * this.width * 0.5) % this.width) + this.width) % this.width;
      context.moveTo(x, y - 30);
      context.lineTo(x - 3, y - 30 + 9 + star.size * 4);
    }
    context.stroke();
    context.restore();
  }

  private nightAt(camera: number): number {
    const { night } = this.theme;
    return night ? clamp((camera - night.from) / (night.to - night.from), 0, 1) : 0;
  }

  private drawItems(
    context: CanvasRenderingContext2D,
    items: readonly Item[],
    camera: number,
    speed: number,
    tiltX: number,
  ): void {
    for (const { sprite, at, y, scale } of items) {
      const width = sprite.width * scale;
      const x = this.width / 2 + (at - camera) * this.width * speed - tiltX * speed * 14 - width / 2;
      if (x > this.width || x + width < 0) continue;
      const height = sprite.height * scale;
      context.drawImage(sprite.canvas, x, this.floorY + y - height, width, height);
    }
  }

  private sprite(name: SceneryName): Sprite {
    let sprite = this.sprites.get(name);
    if (!sprite) {
      sprite = paintScenery(name, this.unit);
      this.sprites.set(name, sprite);
    }
    return sprite;
  }

  private placeItems(random: () => number): void {
    const { theme, unit } = this;
    const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
    // 画面が横に広いほど、同じ間隔に見えるよう数を増やす
    const place = (target: Item[], zones: readonly Zone[], speed: number, y: () => number) => {
      for (const { from, to, items, gap, scale } of zones) {
        const spacing = gap / speed / this.width;
        for (let at = from; at < to; at += spacing * (0.7 + random() * 0.6)) {
          const size = scale[0] + random() * (scale[1] - scale[0]);
          target.push({ sprite: this.sprite(pick(items)), at, y: y(), scale: size });
        }
      }
    };

    // 虹・太陽・月・雲は空のいちばん奥、山はその手前
    for (const { item, at, height, scale } of theme.skyItems) {
      this.far.push({ sprite: this.sprite(item), at, y: -this.floorY * height, scale });
    }
    place(this.far, [{ from: 0.3, to: 5.8, items: theme.hills, gap: 190, scale: [0.85, 1.1] }], FAR, () => -34);
    place(this.back, theme.back, BACK, () => -40);
    for (const { item, at, height, scale } of theme.landmarks) {
      this.middle.push({ sprite: this.sprite(item), at, y: -height, scale });
    }
    place(this.middle, theme.middle, 1, () => -30 + random() * 6);
    for (const at of theme.lamps ?? []) this.middle.push({ sprite: this.sprite("lamp"), at, y: -26, scale: 1 });
    place(this.front, theme.front, FRONT, () => unit * (1.25 + random() * 0.5));
  }

  /** 舞台の雪原から最後の広場までを、1枚の続いた地面として描く。 */
  private paintGround(): HTMLCanvasElement {
    const { theme } = this;
    const totalWidth = this.width * (CHECKPOINT_COUNT + 1);
    const totalHeight = this.height + 60 - this.groundTop;
    const floor = this.floorY - this.groundTop;
    const paint = (draw: (context: CanvasRenderingContext2D) => void) => {
      const canvas = createCanvas(totalWidth * this.pixelRatio, totalHeight * this.pixelRatio);
      const context = getContext(canvas);
      context.scale(canvas.width / totalWidth, canvas.height / totalHeight);
      draw(context);
      return canvas;
    };

    // ダンスの舞台の雪原の端(床より14px上)から、なだらかに草原の高さへ上がる
    const topAt = (x: number) => {
      const t = clamp((x / this.width - 0.98) / 0.45, 0, 1);
      const rise = t * t * (3 - 2 * t);
      const bumpy = clamp((x / this.width - 1.6) / 0.4, 0, 1) * (theme.bumps ?? 0);
      return floor - 14 - rise * (44 + 7 * Math.sin((x / this.width) * 5)) - bumpy * Math.abs(Math.sin(x / 34));
    };
    const surface = (context: CanvasRenderingContext2D) => {
      context.beginPath();
      context.moveTo(0, totalHeight);
      for (let x = 0; x <= totalWidth + 8; x += 8) context.lineTo(x, topAt(x));
      context.lineTo(totalWidth, totalHeight);
      context.closePath();
    };
    const vertical = (context: CanvasRenderingContext2D, colors: readonly [string, string, string]) => {
      const gradient = context.createLinearGradient(0, floor - 50, 0, totalHeight - 60);
      gradient.addColorStop(0, colors[0]);
      gradient.addColorStop(0.35, colors[1]);
      gradient.addColorStop(1, colors[2]);
      return gradient;
    };
    /** 横方向のぼかしを付けて重ね、色の境目をなくす。from〜to は画面単位。 */
    const blendIn = (context: CanvasRenderingContext2D, layer: HTMLCanvasElement) => {
      context.drawImage(layer, 0, 0, totalWidth, totalHeight);
    };
    const faded = (draw: (context: CanvasRenderingContext2D) => void, stops: Stops) =>
      paint((context) => {
        draw(context);
        context.globalCompositeOperation = "destination-in";
        const mask = context.createLinearGradient(0, 0, totalWidth, 0);
        for (const [screen, alpha] of stops) {
          mask.addColorStop(screen / (CHECKPOINT_COUNT + 1), `rgba(0, 0, 0, ${alpha})`);
        }
        context.fillStyle = mask;
        context.fillRect(0, 0, totalWidth, totalHeight);
      });

    return paint((context) => {
      surface(context);
      context.fillStyle = vertical(context, SNOW);
      context.fill();

      for (const { colors, stops } of theme.fields) {
        blendIn(
          context,
          faded((layer) => {
            surface(layer);
            layer.fillStyle = vertical(layer, colors);
            layer.fill();
          }, stops),
        );
      }

      // 道の奥に広がる池
      if (theme.lakeAt !== undefined) {
        const lakeCenter = (theme.lakeAt + 0.5) * this.width;
        const lakeRadius = Math.max(0.44 * this.width, 150);
        context.beginPath();
        context.ellipse(lakeCenter, floor - 33, lakeRadius + 9, 23, 0, 0, Math.PI * 2);
        context.fillStyle = "#e9dbae";
        context.fill();
        context.beginPath();
        context.ellipse(lakeCenter, floor - 33, lakeRadius, 18, 0, 0, Math.PI * 2);
        context.fillStyle = "#6fbfd4";
        context.fill();
        context.strokeStyle = "rgba(255, 255, 255, 0.75)";
        context.lineWidth = 2.5;
        context.lineCap = "round";
        for (const [offset, y, length] of [[-0.62, -4, 34], [-0.2, 6, 26], [0.3, -7, 40], [0.66, 3, 24]]) {
          context.beginPath();
          context.moveTo(lakeCenter + offset * lakeRadius, floor - 33 + y);
          context.lineTo(lakeCenter + offset * lakeRadius + length, floor - 33 + y);
          context.stroke();
        }
      }

      const { path } = theme;
      if (path) {
        blendIn(
          context,
          faded((layer) => {
            layer.beginPath();
            for (let x = 0; x <= totalWidth + 8; x += 8) layer.lineTo(x, floor - 11 + 3 * Math.sin(x / 47));
            for (let x = totalWidth + 8; x >= 0; x -= 8) layer.lineTo(x, floor + 27 + 4 * Math.sin(x / 61 + 1));
            layer.closePath();
            layer.fillStyle = path.color;
            layer.fill();
            layer.fillStyle = path.speck;
            const random = seededRandom(9);
            for (let x = 0; x < totalWidth; x += 26 + random() * 40) {
              layer.beginPath();
              layer.ellipse(x, floor + random() * 20, 3 + random() * 4, 2, 0, 0, Math.PI * 2);
              layer.fill();
            }
          }, path.stops),
        );
      }

      if (theme.rainbowPath) {
        blendIn(
          context,
          faded((layer) => {
            const band = 44 / RAINBOW_COLORS.length;
            layer.fillStyle = "rgba(30, 60, 80, 0.25)";
            layer.fillRect(0, floor + 28, totalWidth, 9);
            RAINBOW_COLORS.forEach((color, i) => {
              layer.fillStyle = color;
              layer.fillRect(0, floor - 14 + i * band, totalWidth, band + 1);
            });
          }, theme.rainbowPath),
        );
      }
    });
  }
}

function mixColor(from: Rgb, to: Rgb, amount: number): string {
  const [r, g, b] = from.map((value, i) => Math.round(value + (to[i] - value) * amount));
  return `rgb(${r}, ${g}, ${b})`;
}

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
