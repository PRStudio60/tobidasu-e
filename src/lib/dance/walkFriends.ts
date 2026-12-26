import { clamp } from "@/lib/image/pixelMath";
import { createCutoutSprite, type CompanionPicture } from "./companions";
import { paintFriend, paintScenery, type FriendKind, type Sprite } from "./scenerySprites";

const JOIN_SECONDS = 0.9;
const GATHER_SECONDS = 0.8;
const HOP_SECONDS = 0.6;

/** 並ぶときの、前の人との間隔(unit 単位)。 */
const SPACING = 0.62;

/** 用意してある動物か、保存済みの作品。 */
export type WalkFriend = FriendKind | CompanionPicture;

export interface FriendsFrame {
  width: number;
  floorY: number;
  camera: number;
  beat: number;
  walking: boolean;
  /** 1 = 右へ歩いている、-1 = 左へ戻っている。 */
  direction: 1 | -1;
  actorX: number;
  /** 主人公の体の半分の幅(px)。 */
  actorHalf: number;
}

interface Friend {
  sprite: Sprite;
  /** 0 = 道ばたで待っている、1 = 列に加わった。 */
  joined: number;
}

/** 場面ごとに1体ずつ加わり、うしろをついて歩き、最後に横へ広がって踊る仲間たち。 */
export class WalkFriends {
  private readonly friends: Friend[];
  private readonly cover: Sprite | null;
  private gathered = 0;
  private hopTime = HOP_SECONDS;

  constructor(
    members: readonly WalkFriend[],
    hide: boolean,
    private readonly unit: number,
  ) {
    this.friends = members.map((member) => ({
      sprite:
        typeof member === "string" ? paintFriend(member, unit) : createCutoutSprite(member, unit * 1.2, unit * 1.55),
      joined: 0,
    }));
    this.cover = hide ? paintScenery("bushOrange", unit * 1.35) : null;
  }

  get joinedCount(): number {
    return this.friends.reduce((sum, friend) => sum + friend.joined, 0);
  }

  /** 主人公がタップされたら、仲間も一緒に跳ねる。 */
  hop(): void {
    this.hopTime = 0;
  }

  /** reached = 着いた場面の番号(まだなら -1)。戻ったときは、その先の仲間が待ち場所へ帰る。 */
  update(delta: number, reached: number, atGoal: boolean): void {
    this.friends.forEach((friend, index) => {
      const step = delta / JOIN_SECONDS;
      friend.joined = clamp(friend.joined + (index <= reached ? step : -step), 0, 1);
    });
    this.gathered = clamp(this.gathered + (atGoal ? delta : -delta) / GATHER_SECONDS, 0, 1);
    this.hopTime = Math.min(HOP_SECONDS, this.hopTime + delta);
  }

  draw(context: CanvasRenderingContext2D, frame: FriendsFrame): void {
    const { unit } = this;
    const { width, floorY, camera, beat } = frame;
    const gather = smooth(this.gathered);

    this.friends.forEach(({ sprite, joined }, index) => {
      const waitX = width / 2 + (index + 1 - camera) * width + Math.min(width * 0.33, unit * 3);
      const queueX = frame.actorX - frame.direction * (frame.actorHalf + (0.3 + index * SPACING) * unit);
      const join = smooth(joined);
      if (this.cover && joined > 0) this.drawCover(context, this.cover, waitX, floorY);
      const spot = this.goalSpot(index, width);
      const x = mix(mix(waitX, queueX, join), spot.x, gather);
      if (x < -unit || x > width + unit) return;

      // 手前の仲間ほど下に置いて、重なっても顔が見えるようにする
      const base = floorY + mix(mix(this.cover ? -8 : 4, 4 + index * 5, join), spot.y, gather);
      const phase = beat + index * 0.5;
      const step = Math.abs(Math.sin(Math.PI * phase));
      const bounce = mix(frame.walking && joined === 1 ? 0.13 : 0.05, 0.42, gather) * step;
      const leap = Math.sin(Math.PI * joined) * 0.7 + Math.sin((Math.PI * this.hopTime) / HOP_SECONDS) * 0.6;
      const hidden = this.cover ? (1 - clamp(joined * 4, 0, 1)) * (0.72 - 0.08 * Math.sin(beat * Math.PI)) : 0;
      const roll = Math.sin(Math.PI * phase) * mix(0.07, 0.24, gather);
      const scale = mix(1, 1.15, gather);

      context.save();
      if (!hidden) {
        context.fillStyle = "rgba(11, 43, 48, 0.24)";
        context.beginPath();
        context.ellipse(x, base, unit * 0.36 * scale, unit * 0.09, 0, 0, Math.PI * 2);
        context.fill();
      }
      if (hidden) {
        // しげみから上だけを見せる
        context.beginPath();
        context.rect(x - unit, base - unit * 3, unit * 2, unit * 3);
        context.clip();
      }
      context.translate(x, base - (bounce + leap - hidden) * unit);
      context.rotate(roll);
      context.scale(scale * (1.05 - 0.07 * step), scale * (0.95 + 0.08 * step));
      context.drawImage(sprite.canvas, -sprite.width / 2, -sprite.height, sprite.width, sprite.height);
      context.restore();
      if (this.cover && joined === 0) this.drawCover(context, this.cover, waitX, floorY);
    });
  }

  private drawCover(context: CanvasRenderingContext2D, cover: Sprite, x: number, floorY: number): void {
    context.drawImage(cover.canvas, x - cover.width / 2, floorY + 2 - cover.height, cover.width, cover.height);
  }

  /** ゴールでの立ち位置。主人公を真ん中に、内側・外側の順で左右に並び、内側は一段奥に立つ。 */
  private goalSpot(index: number, width: number): { x: number; y: number } {
    const side = index % 2 === 0 ? -1 : 1;
    const outer = index >= 2;
    const reach = Math.min(width * (outer ? 0.37 : 0.24), this.unit * (outer ? 3.6 : 2.3));
    return { x: width / 2 + side * reach, y: outer ? 26 : -this.unit * 0.42 };
  }
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function mix(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}
