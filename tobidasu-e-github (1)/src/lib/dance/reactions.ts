import type { ParticleShape } from "./particles";
import type { Pose } from "./presets";

export type ReactionId = "jump" | "spin" | "giggle" | "love" | "bouncy";

export interface Reaction {
  seconds: number;
  /** タップした瞬間に飛び出すもの。 */
  shape: ParticleShape;
  count: number;
  /** t(0〜1)の時点の動きを、歩く・話すなどの今の動きに重ねる。0 と 1 では元の動きに戻る。 */
  apply: (pose: Pose, t: number) => Pose;
}

const { PI, sin, abs } = Math;

export const REACTIONS: Record<ReactionId, Reaction> = {
  /** 高くジャンプ */
  jump: {
    seconds: 0.95,
    shape: "star",
    count: 22,
    apply: (pose, t) => {
      const crouch = t < 0.16 ? sin((PI * t) / 0.16) : 0;
      const air = t < 0.16 ? 0 : sin((PI * (t - 0.16)) / 0.84);
      return {
        ...pose,
        jump: pose.jump + 0.5 * air,
        scaleX: pose.scaleX * (1 + 0.16 * crouch - 0.06 * air),
        scaleY: pose.scaleY * (1 - 0.24 * crouch + 0.1 * air),
      };
    },
  },
  /** くるっと1回転 */
  spin: {
    seconds: 0.85,
    shape: "note",
    count: 9,
    apply: (pose, t) => ({
      ...pose,
      yaw: pose.yaw + PI * 2 * t * t * (3 - 2 * t),
      jump: pose.jump + 0.14 * sin(PI * t),
    }),
  },
  /** くすぐられて、ぷるぷる笑う */
  giggle: {
    seconds: 1,
    shape: "smile",
    count: 6,
    apply: (pose, t) => {
      const fade = sin(PI * t);
      return {
        ...pose,
        shiftX: pose.shiftX + 0.035 * sin(t * PI * 14) * fade,
        roll: pose.roll + 0.09 * sin(t * PI * 14 + 1) * fade,
        scaleY: pose.scaleY * (1 - 0.08 * fade),
        scaleX: pose.scaleX * (1 + 0.07 * fade),
      };
    },
  },
  /** ふくらんで、ハートがあふれる */
  love: {
    seconds: 1,
    shape: "heart",
    count: 14,
    apply: (pose, t) => {
      const puff = sin(PI * t);
      return {
        ...pose,
        scaleX: pose.scaleX * (1 + 0.16 * puff),
        scaleY: pose.scaleY * (1 + 0.13 * puff),
        roll: pose.roll + 0.14 * sin(PI * 4 * t) * puff,
      };
    },
  },
  /** ゴムまりのように3回はずむ */
  bouncy: {
    seconds: 1.15,
    shape: "star",
    count: 14,
    apply: (pose, t) => {
      const air = abs(sin(PI * 3 * t)) * (1 - 0.55 * t);
      const land = 1 - abs(sin(PI * 3 * t));
      const fade = sin(PI * t);
      return {
        ...pose,
        jump: pose.jump + 0.24 * air,
        scaleX: pose.scaleX * (1 + 0.2 * land * fade - 0.06 * air),
        scaleY: pose.scaleY * (1 - 0.22 * land * fade + 0.08 * air),
      };
    },
  },
};

export const REACTION_IDS = ["jump", "spin", "giggle", "love", "bouncy"] as const satisfies readonly ReactionId[];
