import { createCanvas, getContext } from "@/lib/image/loadImage";
import { clamp } from "@/lib/image/pixelMath";
import type { DancePresetId } from "@/lib/types";
import { getPreset, mixPose, REST_POSE } from "./presets";
import type { Sprite } from "./scenerySprites";
import { createPuffyTexture } from "./sprite";

/** 主役と一緒に踊る・歩く、保存済みの作品1枚。 */
export interface CompanionPicture {
  id: string;
  title: string;
  preset: DancePresetId;
  source: CanvasImageSource;
  width: number;
  height: number;
}

const TEXTURE_SIZE = 300;
const OUTLINE = "#fff9ea";
const POP_SECONDS = 0.6;

/** 作品を、白いふちの付いた切り抜きにする。返す大きさは maxWidth × maxHeight に収まる。 */
export function createCutoutSprite(picture: CompanionPicture, maxWidth: number, maxHeight: number): Sprite {
  const texture = createPuffyTexture(picture.source, picture.width, picture.height, TEXTURE_SIZE);
  const edge = 5;
  const width = texture.width + edge * 2;
  const height = texture.height + edge * 2;

  const silhouette = createCanvas(texture.width, texture.height);
  const silhouetteContext = getContext(silhouette);
  silhouetteContext.drawImage(texture, 0, 0);
  silhouetteContext.globalCompositeOperation = "source-in";
  silhouetteContext.fillStyle = OUTLINE;
  silhouetteContext.fillRect(0, 0, silhouette.width, silhouette.height);

  const canvas = createCanvas(width, height);
  const context = getContext(canvas);
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    context.drawImage(silhouette, edge + Math.cos(angle) * (edge - 1), edge + Math.sin(angle) * (edge - 1));
  }
  context.drawImage(texture, edge, edge);

  const scale = Math.min(maxWidth / width, maxHeight / height);
  return { canvas, width: width * scale, height: height * scale };
}

interface Dancer {
  picture: CompanionPicture;
  /** 高さ1を基準にした切り抜き。 */
  sprite: Sprite;
  age: number;
}

export interface ChorusFrame {
  width: number;
  height: number;
  floorY: number;
  beat: number;
  tiltX: number;
  /** 主役の大きさ(px)。 */
  heroWidth: number;
  heroHeight: number;
  reducedMotion: boolean;
}

/** 主役の左右で、それぞれの踊りを踊る作品たち。人数と画面の幅に合わせて、重ならない大きさに並べる。 */
export class Chorus {
  private dancers: Dancer[] = [];

  /** 渡された作品だけにする。続けて出る作品は踊りを途切れさせず、消えた作品はすぐいなくなる。 */
  setPictures(pictures: readonly CompanionPicture[]): void {
    const current = new Map(this.dancers.map((dancer) => [dancer.picture.id, dancer]));
    this.dancers = pictures.map((picture, index) => {
      const existing = current.get(picture.id);
      if (existing?.picture.source === picture.source) return { ...existing, picture };
      return { picture, sprite: createCutoutSprite(picture, Infinity, 1), age: -0.3 - index * 0.12 };
    });
  }

  update(delta: number): void {
    for (const dancer of this.dancers) dancer.age += delta;
  }

  draw(context: CanvasRenderingContext2D, frame: ChorusFrame): void {
    const { width, height, floorY, beat, tiltX, heroWidth, heroHeight } = frame;
    // 主役の横から画面の端までを、片側の人数で等分する
    const inner = heroWidth * 0.46;
    const band = Math.min(width / 2 - inner - 4, height * 0.85);
    const perSide = band > 300 ? 3 : 2;
    const shown = this.dancers.slice(0, perSide * 2);

    shown.forEach(({ picture, sprite, age }, index) => {
      if (age <= 0) return;
      // 右・左・右・左…の順に、主役の近くから並ぶ
      const side = index % 2 === 0 ? 1 : -1;
      const place = Math.floor(index / 2);
      const count = Math.floor((shown.length + (side === 1 ? 1 : 0)) / 2);
      const slot = band / count;
      const size = Math.min(heroHeight * (count === 1 ? 0.62 : 0.54), (slot * 0.94) / sprite.width);

      // 少しずつ遅れて踊り、波のように見せる
      const dance = getPreset(picture.preset).poseAt(beat + 4 - (index + 1) * 0.22);
      const pose = frame.reducedMotion ? mixPose(REST_POSE, { ...dance, yaw: Math.sin(dance.yaw) }, 0.4) : dance;
      const pop = popScale(clamp(age / POP_SECONDS, 0, 1));
      const x = width / 2 + side * (inner + slot * (place + 0.5)) - tiltX * 10;
      const y = floorY + (place % 2 === 0 ? 0 : 12);
      const turn = Math.cos(pose.yaw + pose.twist * 0.3);
      const facing = Math.sign(turn || 1) * Math.max(0.1, Math.abs(turn));

      context.save();
      context.fillStyle = "rgba(11, 43, 48, 0.28)";
      context.beginPath();
      context.ellipse(x, y, size * sprite.width * 0.36 * pop, size * 0.05, 0, 0, Math.PI * 2);
      context.fill();
      context.translate(x + pose.shiftX * size, y - pose.jump * size * 0.7);
      context.rotate(pose.roll);
      // 上にいくほど横へ流れる波は、斜めにずらして表す
      context.transform(1, 0, -Math.sin(pose.wavePhase + 2.4) * pose.wave, 1, 0, 0);
      context.scale(facing * pose.scaleX * pop * size, pose.scaleY * pop * size);
      context.drawImage(sprite.canvas, -sprite.width / 2, -sprite.height, sprite.width, sprite.height);
      context.restore();
    });
  }
}

/** 少し行きすぎてから戻る、飛び出し方。 */
function popScale(t: number): number {
  const s = 1.7;
  return 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;
}
