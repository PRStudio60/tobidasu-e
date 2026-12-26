import type { DancePresetId } from "@/lib/types";

/** ある瞬間の体の形。長さの単位は「絵の高さ = 1」、角度はラジアン。 */
export interface Pose {
  jump: number;
  shiftX: number;
  scaleX: number;
  scaleY: number;
  /** 足元を中心にした左右の傾き。 */
  roll: number;
  /** 縦軸まわりの回転。 */
  yaw: number;
  /** 高さによって変わる回転(ひねり)。 */
  twist: number;
  /** 上にいくほど大きくなる横波。 */
  wave: number;
  wavePhase: number;
}

export interface DancePreset {
  id: DancePresetId;
  label: string;
  poseAt(beat: number): Pose;
  /** beat 拍目の瞬間に出すキラキラの数。 */
  sparklesOnBeat(beat: number): number;
}

const { PI, sin, cos, exp } = Math;

function smoothstep(value: number): number {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

/** 時刻0で最大になる、着地のつぶれ。 */
function impact(distance: number, width: number): number {
  return exp(-((distance / width) ** 2));
}

const hop: DancePreset = {
  id: "hop",
  label: "ぴょんぴょん",
  poseAt(beat) {
    const phase = beat - Math.floor(beat);
    const air = sin(PI * phase);
    const squash = impact(Math.min(phase, 1 - phase), 0.13);
    const side = sin(PI * beat);
    return {
      jump: 0.24 * air,
      shiftX: 0.05 * side,
      scaleX: 1 - 0.05 * air + 0.15 * squash,
      scaleY: 1 + 0.08 * air - 0.2 * squash,
      roll: 0.11 * side,
      yaw: 0.28 * side,
      twist: 0,
      wave: 0.025 * side,
      wavePhase: 0,
    };
  },
  sparklesOnBeat: () => 6,
};

const twist: DancePreset = {
  id: "twist",
  label: "ツイスト",
  poseAt(beat) {
    const side = sin(PI * beat);
    const bounce = cos(2 * PI * beat);
    return {
      jump: 0,
      shiftX: -0.05 * side,
      scaleX: 1 + 0.04 * bounce,
      scaleY: 0.96 - 0.05 * bounce,
      roll: 0.07 * side,
      yaw: -0.45 * side,
      twist: 1.5 * side,
      wave: 0.03 * side,
      wavePhase: 0,
    };
  },
  sparklesOnBeat: () => 5,
};

const groove: DancePreset = {
  id: "groove",
  label: "ゆらゆら",
  poseAt(beat) {
    const side = sin(PI * beat);
    const bounce = cos(2 * PI * beat);
    return {
      jump: 0,
      shiftX: 0.11 * side,
      scaleX: 1 + 0.03 * bounce,
      scaleY: 1 - 0.045 * bounce,
      roll: 0.13 * side,
      yaw: 0.2 * sin(PI * beat + 0.8),
      twist: 0.2 * side,
      wave: 0.1,
      wavePhase: PI * beat,
    };
  },
  sparklesOnBeat: (beat) => (beat % 2 === 0 ? 7 : 2),
};

/** 4拍で1セット: しゃがむ → 回転ジャンプ → 着地 → 決めポーズ */
const starburst: DancePreset = {
  id: "starburst",
  label: "スター",
  poseAt(beat) {
    const phase = beat - Math.floor(beat / 4) * 4;
    const crouch = smoothstep(phase / 0.55) * (1 - smoothstep((phase - 0.85) / 0.25));
    const flight = Math.min(1, Math.max(0, (phase - 1) / 1.3));
    const air = sin(PI * flight);
    const landing = phase > 1.7 ? impact(phase - 2.35, 0.16) : 0;
    const step = phase > 2.5 ? sin(PI * 2 * (phase - 2.5)) * (1 - smoothstep((phase - 3.7) / 0.3)) : 0;
    const shiver = crouch * sin(beat * PI * 12) * 0.02;
    return {
      jump: 0.42 * air,
      shiftX: shiver,
      scaleX: 1 + 0.18 * crouch - 0.04 * air + 0.17 * landing,
      scaleY: 1 - 0.26 * crouch + 0.12 * air - 0.22 * landing,
      roll: 0.13 * step,
      yaw: 2 * PI * smoothstep(flight) + 0.35 * step,
      twist: 0,
      wave: 0.03 * step,
      wavePhase: 0,
    };
  },
  sparklesOnBeat: (beat) => (((beat % 4) + 4) % 4 === 1 ? 44 : 4),
};

export const DANCE_PRESETS: readonly DancePreset[] = [hop, twist, groove, starburst];

export function getPreset(id: DancePresetId): DancePreset {
  return DANCE_PRESETS.find((preset) => preset.id === id) ?? hop;
}

/** from から to へ amount(0〜1) の割合で混ぜる。踊りの切り替えをなめらかにする。 */
export function mixPose(from: Pose, to: Pose, amount: number): Pose {
  const mix = (a: number, b: number) => a + (b - a) * amount;
  return {
    jump: mix(from.jump, to.jump),
    shiftX: mix(from.shiftX, to.shiftX),
    scaleX: mix(from.scaleX, to.scaleX),
    scaleY: mix(from.scaleY, to.scaleY),
    roll: mix(from.roll, to.roll),
    yaw: mix(from.yaw, to.yaw),
    twist: mix(from.twist, to.twist),
    wave: mix(from.wave, to.wave),
    wavePhase: mix(from.wavePhase, to.wavePhase),
  };
}

export const REST_POSE: Pose = {
  jump: 0,
  shiftX: 0,
  scaleX: 1,
  scaleY: 1,
  roll: 0,
  yaw: 0,
  twist: 0,
  wave: 0,
  wavePhase: 0,
};
