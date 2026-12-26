import { createCanvas, getContext } from "@/lib/image/loadImage";

const MAX_SPARKLES = 150;
const SPRITE_SIZE = 64;
const SPARKLE_COLORS = ["#ffd45e", "#fff6d8", "#ff8d72", "#8fe3c0"];

/** 飛び散るものの形。star 以外は絵文字で描く。 */
export type ParticleShape = "star" | "heart" | "note" | "smile";
const EMOJI_SHAPES = { heart: "💖", note: "🎵", smile: "😆" } as const;

interface Sparkle {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  size: number;
  spin: number;
  age: number;
  life: number;
  sprite: HTMLCanvasElement;
  /** 絵文字は、光に溶けないようそのまま重ね、あまり回さない。 */
  emoji: boolean;
  inFront: boolean;
}

interface Snowflake {
  x: number; // 0〜1
  y: number; // 0〜1
  depth: number; // 0(奥)〜1(手前)
  phase: number;
}

/** 降る雪と、拍に合わせて飛び散るキラキラ。 */
export class ParticleSystem {
  private readonly stars = SPARKLE_COLORS.map(createStarSprite);
  private readonly flake = createGlowSprite("#ffffff");
  private readonly snow: Snowflake[];
  private readonly emojis = new Map<ParticleShape, HTMLCanvasElement>();
  private sparkles: Sparkle[] = [];

  constructor(snowCount: number) {
    this.snow = Array.from({ length: snowCount }, () => ({
      x: Math.random(),
      y: Math.random(),
      depth: Math.random(),
      phase: Math.random() * Math.PI * 2,
    }));
  }

  /** (x, y) を中心に、radius の輪から外へ向けて散らす。 */
  burst(count: number, x: number, y: number, radius: number, shape: ParticleShape = "star"): void {
    const emoji = shape === "star" ? null : this.emojiSprite(shape);
    const room = MAX_SPARKLES - this.sparkles.length;
    for (let i = 0; i < Math.min(count, room); i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = radius * (0.5 + Math.random() * 1.3);
      this.sparkles.push({
        x: x + Math.cos(angle) * radius * 0.75,
        y: y + Math.sin(angle) * radius * 0.75,
        velocityX: Math.cos(angle) * speed,
        velocityY: Math.sin(angle) * speed - radius * 0.55,
        size: emoji ? 13 + Math.random() * 11 : 9 + Math.random() * 19,
        spin: (Math.random() - 0.5) * (emoji ? 0.8 : 4),
        age: 0,
        life: 0.7 + Math.random() * 0.9,
        sprite: emoji ?? this.stars[Math.floor(Math.random() * SPARKLE_COLORS.length)],
        emoji: emoji !== null,
        inFront: emoji !== null || Math.random() < 0.45,
      });
    }
  }

  private emojiSprite(shape: Exclude<ParticleShape, "star">): HTMLCanvasElement {
    let sprite = this.emojis.get(shape);
    if (!sprite) {
      sprite = createEmojiSprite(EMOJI_SHAPES[shape], SPRITE_SIZE);
      this.emojis.set(shape, sprite);
    }
    return sprite;
  }

  update(deltaSeconds: number): void {
    const drag = Math.exp(-1.7 * deltaSeconds);
    for (const sparkle of this.sparkles) {
      sparkle.age += deltaSeconds;
      sparkle.velocityX *= drag;
      sparkle.velocityY = sparkle.velocityY * drag + 60 * deltaSeconds;
      sparkle.x += sparkle.velocityX * deltaSeconds;
      sparkle.y += sparkle.velocityY * deltaSeconds;
    }
    this.sparkles = this.sparkles.filter((sparkle) => sparkle.age < sparkle.life);

    for (const flake of this.snow) {
      flake.y += (0.035 + flake.depth * 0.07) * deltaSeconds;
      flake.phase += deltaSeconds * 0.9;
      if (flake.y > 1.03) {
        flake.y = -0.03;
        flake.x = Math.random();
      }
    }
  }

  draw(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
    tiltX: number,
    tiltY: number,
    inFront: boolean,
    snowAlpha = 1,
  ): void {
    context.save();
    for (const flake of this.snow) {
      if (snowAlpha <= 0) break;
      if (flake.depth > 0.72 !== inFront) continue;
      const parallax = 8 + flake.depth * 46;
      const x = flake.x * width + Math.sin(flake.phase) * 10 - tiltX * parallax;
      const y = flake.y * height + tiltY * parallax * 0.4;
      const size = 4 + flake.depth * 9;
      context.globalAlpha = (0.35 + flake.depth * 0.45) * snowAlpha;
      context.drawImage(this.flake, x - size / 2, y - size / 2, size, size);
    }
    for (const sparkle of this.sparkles) {
      if (sparkle.inFront !== inFront) continue;
      const progress = sparkle.age / sparkle.life;
      const twinkle = sparkle.emoji ? 1 : 0.72 + 0.28 * Math.sin(sparkle.age * 22);
      const size = sparkle.size * 2 * Math.sin(Math.PI * Math.min(1, progress * 0.9 + 0.12)) * twinkle;
      const parallax = inFront ? 40 : 12;
      context.save();
      context.globalCompositeOperation = sparkle.emoji ? "source-over" : "lighter";
      context.globalAlpha = Math.max(0, 1 - progress ** 2);
      context.translate(sparkle.x - tiltX * parallax, sparkle.y + tiltY * parallax * 0.4);
      context.rotate(sparkle.spin * sparkle.age);
      context.drawImage(sparkle.sprite, -size / 2, -size / 2, size, size);
      context.restore();
    }
    context.restore();
  }
}

export function createEmojiSprite(emoji: string, size: number): HTMLCanvasElement {
  const canvas = createCanvas(size, size);
  const context = getContext(canvas);
  context.font = `${size * 0.75}px "Apple Color Emoji", "Noto Color Emoji", "Segoe UI Emoji", sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(emoji, size / 2, size * 0.55);
  return canvas;
}

export function createGlowSprite(color: string): HTMLCanvasElement {
  const canvas = createCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const context = getContext(canvas);
  const center = SPRITE_SIZE / 2;
  const gradient = context.createRadialGradient(center, center, 0, center, center, center);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.35, `${color}b0`);
  gradient.addColorStop(1, `${color}00`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return canvas;
}

function createStarSprite(color: string): HTMLCanvasElement {
  const canvas = createCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const context = getContext(canvas);
  const center = SPRITE_SIZE / 2;
  context.globalAlpha = 0.35;
  context.drawImage(createGlowSprite(color), 0, 0);
  context.globalAlpha = 1;
  context.translate(center, center);
  for (const [size, fill] of [
    [center * 0.96, color],
    [center * 0.55, "#ffffff"],
  ] as const) {
    context.fillStyle = fill;
    context.beginPath();
    context.moveTo(0, -size);
    for (let i = 1; i <= 4; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 2;
      context.quadraticCurveTo(0, 0, Math.cos(angle) * size, Math.sin(angle) * size);
    }
    context.fill();
  }
  return canvas;
}
