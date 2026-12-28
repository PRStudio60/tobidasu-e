import { pageview } from "@vercel/analytics";

/** 数えたい出来事。Vercelの Web Analytics に、ページの閲覧と同じ形で並ぶ。名前や絵などの中身は送らない。 */
export type Step =
  | `made-${number}` // 作品を作った(何作目か)
  | "limit" // 無料分を使い切った案内を見た
  | "story" // お話を始めた
  | "share-made" // シェア用の動画か画像ができた
  | "share-sent" // シェア・保存・Xのどれかを押した
  | "more"; // 作者のほかのアプリを開いた

/** 有料プランだけの「カスタムイベント」を使わず、無料でも見られるページの閲覧として数える。 */
export function recordStep(step: Step): void {
  const path = `/step/${step}`;
  try {
    pageview({ route: path, path });
  } catch (error) {
    console.warn("[analytics] 記録できません。", error);
  }
}
