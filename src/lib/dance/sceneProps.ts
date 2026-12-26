import { clamp } from "@/lib/image/pixelMath";
import { createCanvas, getContext } from "@/lib/image/loadImage";
import { createEmojiSprite } from "./particles";
import { paintFriend, paintScenery, type FriendKind, type SceneryName, type Sprite } from "./scenerySprites";

export type PropArt = { emoji: string } | { scenery: SceneryName } | { friend: FriendKind };

/**
 * ものの動き。
 * shake = ぐらぐら / tremble = ぶるぶる / roll = 右へ転がっていく / hop = はねる
 * twinkle = またたく / float = ふわふわ / stretch = にょきっと伸びる / rise = のぼって消える / drip = 落ちて消える
 */
export type PropMotion = "shake" | "tremble" | "roll" | "hop" | "twinkle" | "float" | "stretch" | "rise" | "drip";

/** 場面に置くもの。文章に出てくるものは、文章どおりの場所と動きにする。 */
export interface SceneProp {
  art: PropArt;
  motion?: PropMotion;
  /** 主人公からの左右の位置。±1 で画面の端の近く。 */
  x: number;
  /** 床から下端までの高さ(画面の高さの1/10が1)。省くと床に置く。 */
  y?: number;
  scale?: number;
  /** far = 地面の向こう / behind = 主人公のうしろ(省略時) / front = 主人公の手前 */
  layer?: PropLayer;
  /** その場面に着くまでの姿。着いたときに変わるものにだけ付ける。 */
  before?: { art?: PropArt; motion?: PropMotion };
  /** 次の場面に着いたあとの姿。前の場面のものが画面の端に残っても、文章と食い違わないようにする。 */
  after?: { art: PropArt } | "hidden";
}
export type PropLayer = "far" | "behind" | "front";

export interface PropsFrame {
  width: number;
  height: number;
  floorY: number;
  camera: number;
  beat: number;
  /** 着いた場面の番号(まだなら -1)。 */
  reached: number;
  reducedMotion: boolean;
}

interface Placed {
  prop: SceneProp;
  page: number;
  before: Look;
  now: Look;
  /** null = 消える。 */
  after: Look | null;
}

interface Look {
  sprite: Sprite;
  motion?: PropMotion;
}

/** 奥の景色は、地面よりゆっくり流れる。 */
const FAR_SPEED = 0.5;
const { PI, sin, abs } = Math;

export class SceneProps {
  private readonly items: Placed[];

  constructor(
    pages: readonly { props?: readonly SceneProp[] }[],
    private readonly unit: number,
  ) {
    this.items = pages.flatMap(({ props = [] }, page) =>
      props.map((prop) => {
        const { art, motion, before, after, scale = 1 } = prop;
        const now: Look = { sprite: paintArt(art, unit * scale), motion };
        const lookOf = (other: { art?: PropArt; motion?: PropMotion }): Look => ({
          sprite: other.art ? paintArt(other.art, unit * scale) : now.sprite,
          motion: other.motion,
        });
        return {
          prop,
          page,
          now,
          before: before ? lookOf(before) : now,
          after: after === "hidden" ? null : after ? lookOf(after) : now,
        };
      }),
    );
  }

  draw(context: CanvasRenderingContext2D, layer: PropLayer, frame: PropsFrame): void {
    const { width, height, floorY, camera, beat, reached } = frame;
    const reach = Math.min(width * 0.37, height * 0.3);
    this.items.forEach(({ prop, page, before, now, after }, index) => {
      if ((prop.layer ?? "behind") !== layer) return;
      const offset = (page + 1 - camera) * width * (layer === "far" ? FAR_SPEED : 1);
      if (abs(offset) > width * 1.3) return;
      const look = reached < page ? before : reached === page ? now : after;
      if (!look) return;
      const { sprite, motion } = look;
      const move = moveBy(motion, beat, index, frame.reducedMotion ? 0.4 : 1);
      context.save();
      context.globalAlpha *= move.alpha;
      context.translate(
        width / 2 + offset + prop.x * reach + move.x * this.unit,
        floorY + 6 - ((prop.y ?? 0) + move.y) * this.unit,
      );
      if (motion === "roll") {
        // 転がるものは、まんなかを軸に回す
        context.translate(0, -sprite.height / 2);
        context.rotate(move.angle);
        context.translate(0, sprite.height / 2);
      } else {
        context.rotate(move.angle);
      }
      context.scale(move.scaleX, move.scaleY);
      context.drawImage(sprite.canvas, -sprite.width / 2, -sprite.height, sprite.width, sprite.height);
      context.restore();
    });
  }
}

interface Move {
  x: number;
  y: number;
  angle: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
}
const STILL: Move = { x: 0, y: 0, angle: 0, scaleX: 1, scaleY: 1, alpha: 1 };

/** beat の時点の動き。index で少しずつずらし、並んだものが同じ動きにならないようにする。 */
function moveBy(motion: PropMotion | undefined, beat: number, index: number, amount: number): Move {
  const phase = beat + index * 0.7;
  switch (motion) {
    case undefined:
      return STILL;
    case "shake":
      return { ...STILL, x: 0.05 * amount * sin(PI * beat * 4), angle: 0.09 * amount * sin(PI * beat * 4 + 0.6) };
    case "tremble":
      return { ...STILL, x: 0.04 * amount * sin(PI * beat * 6) };
    case "roll": {
      const t = (((beat / 5 + index * 0.37) % 1) + 1) % 1;
      return { ...STILL, x: t * 4, y: 0.25 * amount * abs(sin(PI * t * 4)), angle: t * PI * 5, alpha: fadeEnds(t) };
    }
    case "hop": {
      const air = abs(sin(PI * phase));
      return { ...STILL, y: 0.3 * amount * air, scaleX: 1.04 - 0.06 * air, scaleY: 0.95 + 0.08 * air };
    }
    case "twinkle": {
      const size = 1 - 0.28 * amount * (0.5 + 0.5 * sin(PI * phase));
      return { ...STILL, scaleX: size, scaleY: size, alpha: 0.4 + 0.6 * ((size - 0.72) / 0.28) };
    }
    case "float":
      return { ...STILL, x: 0.12 * amount * sin((PI * phase) / 3), y: 0.14 * amount * sin((PI * phase) / 2) };
    case "stretch":
      return { ...STILL, scaleY: 1 + 0.22 * amount * (0.5 + 0.5 * sin((PI * phase) / 2)) };
    case "rise":
    case "drip": {
      const t = (((beat / 4 + index * 0.33) % 1) + 1) % 1;
      const distance = motion === "rise" ? 0.7 : -0.45;
      return { ...STILL, x: motion === "rise" ? 0.35 * t : 0, y: distance * t, alpha: fadeEnds(t) };
    }
  }
}

function fadeEnds(t: number): number {
  return clamp(Math.min(t, 1 - t) * 6, 0, 1);
}

function paintArt(art: PropArt, unit: number): Sprite {
  if ("scenery" in art) return paintScenery(art.scenery, unit);
  if ("friend" in art) return paintFriend(art.friend, unit);
  const canvas = createEmojiSprite(art.emoji, Math.round(unit * Math.min(window.devicePixelRatio || 1, 2)));
  return { canvas, width: unit, height: unit };
}

/** おやすみの場面のふとん。絵の大きさに合わせて描き、mattress のあとに主人公、その上に blanket を重ねる。 */
export class Bed {
  private mattress: HTMLCanvasElement | null = null;
  private blanket: HTMLCanvasElement | null = null;
  private size = { width: 0, height: 0 };

  draw(
    context: CanvasRenderingContext2D,
    part: "mattress" | "blanket",
    x: number,
    floorY: number,
    hero: { width: number; height: number },
  ): void {
    const width = Math.round(hero.width * 1.3 + hero.height * 0.22);
    const height = Math.round(hero.height * 1.2);
    if (!this.mattress || !this.blanket || this.size.width !== width || this.size.height !== height) {
      this.size = { width, height };
      this.mattress = paintPart(width, height, drawMattress);
      this.blanket = paintPart(width, height, drawBlanket);
    }
    const top = floorY + hero.height * 0.12 - height;
    context.drawImage(part === "mattress" ? this.mattress : this.blanket, x - width / 2, top, width, height);
  }
}

type PaintPart = (context: CanvasRenderingContext2D, width: number, height: number) => void;

function paintPart(width: number, height: number, draw: PaintPart): HTMLCanvasElement {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = createCanvas(width * ratio, height * ratio);
  const context = getContext(canvas);
  context.scale(ratio, ratio);
  draw(context, width, height);
  return canvas;
}

function drawMattress(c: CanvasRenderingContext2D, w: number, h: number): void {
  fillRounded(c, "#c9b6e4", 0, h * 0.06, w, h * 0.94, w * 0.1);
  fillRounded(c, "#f4edff", w * 0.04, h * 0.09, w * 0.92, h * 0.87, w * 0.08);
  fillRounded(c, "#d7e6f6", w * 0.1, h * 0.03, w * 0.8, h * 0.4, w * 0.12);
  fillRounded(c, "#ffffff", w * 0.1, h * 0.015, w * 0.8, h * 0.39, w * 0.12);
}

function drawBlanket(c: CanvasRenderingContext2D, w: number, h: number): void {
  const top = h * 0.56;
  fillRounded(c, "#4d6fb8", 0, top, w, h - top, w * 0.1);
  c.fillStyle = "#ffd75e";
  for (const [x, y, r] of [[0.16, 0.76, 0.03], [0.4, 0.87, 0.024], [0.62, 0.75, 0.03], [0.85, 0.87, 0.026], [0.2, 0.93, 0.02]]) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = -PI / 2 + (i * PI) / 5;
      const radius = r * w * (i % 2 ? 0.5 : 1.15);
      c.lineTo(x * w + Math.cos(angle) * radius, y * h + sin(angle) * radius);
    }
    c.fill();
  }
  fillRounded(c, "#fff6df", 0, top, w, h * 0.09, h * 0.04);
}

function fillRounded(c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number, r: number): void {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
  c.fill();
}
