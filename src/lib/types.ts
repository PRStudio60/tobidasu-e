export type DancePresetId = "hop" | "twist" | "groove" | "starburst";

export type PersonalityId = "hungry" | "brave" | "relaxed" | "playful";
export type StoryAnimation = "walk" | "hop" | "sway" | "shake" | "grow" | "sleep";
export type StoryTheme = "morning" | "forest" | "storm" | "party" | "night";

export interface StoryPage {
  text: string;
  animation: StoryAnimation;
  bgTheme: StoryTheme;
  emoji: string;
}

export interface PopArtItem {
  id: string;
  title: string;
  imageDataUrl: string; // 加工済みPNG
  originalDataUrl?: string;
  preset: DancePresetId;
  createdAt: string; // ISO8601
  personality?: PersonalityId; // 絵本機能より前の作品には無い
  story?: StoryPage[]; // AIで作ったお話のキャッシュ
}

export interface UsageEntitlement {
  freeTrialUsed: boolean;
  freeTrialLimit: number;
  usedCount: number;
  planTier: "free" | "pro_preview";
}

/** /api/entitlement 系が返す形。 */
export interface EntitlementResponse {
  entitlement: UsageEntitlement;
  testToolsEnabled: boolean;
}

/** /api/story が返す形。 */
export interface StoryResponse {
  pages: StoryPage[];
  source: "ai" | "template";
}

export interface ConsumeResponse extends EntitlementResponse {
  allowed: boolean;
}
