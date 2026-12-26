import { DEFAULT_BGM_VOLUME } from "./bgm";

const MUTED_KEY = "tobidasu-e:muted";
const VOLUME_KEY = "tobidasu-e:bgm-volume";

export interface BgmSettings {
  muted: boolean;
  /** 0〜1 */
  volume: number;
}

export function readBgmSettings(): BgmSettings {
  try {
    const saved = localStorage.getItem(VOLUME_KEY);
    const volume = saved === null ? NaN : Number(saved);
    return {
      muted: localStorage.getItem(MUTED_KEY) === "true",
      volume: volume >= 0 && volume <= 1 ? volume : DEFAULT_BGM_VOLUME,
    };
  } catch {
    return { muted: false, volume: DEFAULT_BGM_VOLUME };
  }
}

export function saveBgmSettings({ muted, volume }: BgmSettings): void {
  try {
    localStorage.setItem(MUTED_KEY, String(muted));
    localStorage.setItem(VOLUME_KEY, String(volume));
  } catch {
    // 保存できない環境では、次回はいつもの音量から始まるだけ
  }
}
