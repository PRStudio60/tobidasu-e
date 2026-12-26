import type { StoryAnimation } from "@/lib/types";
import { getPreset, REST_POSE, type Pose } from "./presets";

const { PI, sin, cos, abs } = Math;

/** 横を向く角度。負の値で、絵が画面の右を向く。 */
const SIDE_YAW = -0.62;

/** 歩き。direction は 1 で右、-1 で左。1拍に1歩ずつ進む。 */
export function walkPose(beat: number, direction: 1 | -1): Pose {
  const step = abs(sin(PI * beat));
  return {
    ...REST_POSE,
    jump: 0.055 * step,
    scaleX: 1.03 - 0.05 * step,
    scaleY: 0.96 + 0.06 * step,
    roll: 0.05 * direction + 0.085 * sin(PI * beat),
    yaw: SIDE_YAW * direction,
    wave: 0.03 * sin(PI * beat),
  };
}

/** 風船で浮かんで進む。足ぶみせず、進む向きへ少し傾いてゆらゆらする。 */
export function floatPose(beat: number, direction: 1 | -1): Pose {
  return {
    ...REST_POSE,
    jump: 0.05 + 0.05 * sin((PI * beat) / 2),
    roll: 0.12 * direction + 0.06 * sin((PI * beat) / 2),
    yaw: SIDE_YAW * 0.8 * direction,
    wave: 0.05,
    wavePhase: (PI * beat) / 2,
  };
}

/** 立ち止まって話している間の動き。頭上の吹き出しにかからないよう、小さめにする。 */
const TALK_POSES: Record<StoryAnimation, (beat: number) => Pose> = {
  walk: (beat) => ({ ...REST_POSE, jump: 0.02 * abs(sin(PI * beat)), roll: 0.05 * sin(PI * beat) }),
  hop: (beat) => ({
    ...REST_POSE,
    jump: 0.09 * abs(sin(PI * beat)),
    scaleY: 0.94 + 0.08 * abs(sin(PI * beat)),
    roll: 0.05 * sin(PI * beat),
  }),
  sway: (beat) => ({ ...REST_POSE, roll: 0.11 * sin((PI * beat) / 2), wave: 0.05, wavePhase: (PI * beat) / 2 }),
  shake: (beat) => ({ ...REST_POSE, shiftX: 0.016 * sin(PI * beat * 5), roll: 0.03 * sin(PI * beat * 5), scaleY: 0.96 }),
  grow: (beat) => {
    const size = 1.02 + 0.08 * sin((PI * beat) / 2);
    return { ...REST_POSE, scaleX: size, scaleY: size };
  },
  sleep: (beat) => ({
    ...REST_POSE,
    roll: 0.07,
    scaleX: 1.02 - 0.015 * cos((PI * beat) / 3),
    scaleY: 0.96 + 0.025 * cos((PI * beat) / 3),
  }),
};

export function talkPose(animation: StoryAnimation, beat: number): Pose {
  return TALK_POSES[animation](beat);
}

/** 仲間と踊るゴール: ぴょんぴょん → ツイスト → スター を4拍ずつくり返す。 */
export function partyPose(beatsSinceGoal: number): Pose {
  const routine = (["hop", "twist", "starburst"] as const)[Math.floor(beatsSinceGoal / 4) % 3];
  return getPreset(routine).poseAt(beatsSinceGoal % 4);
}

/** ゴール: 「スター」の回転ジャンプを1回してから、決めポーズで止まる。 */
export function finalePose(beatsSinceGoal: number): Pose {
  if (beatsSinceGoal < 2.5) return getPreset("starburst").poseAt(beatsSinceGoal);
  const breath = 0.02 * sin(PI * beatsSinceGoal);
  return { ...REST_POSE, scaleX: 1.08 - breath, scaleY: 1.08 + breath, roll: -0.14, yaw: 0.24 };
}
