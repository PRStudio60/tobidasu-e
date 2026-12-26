import type { PersonalityId } from "@/lib/types";

export const PERSONALITIES: readonly { id: PersonalityId; label: string }[] = [
  { id: "hungry", label: "くいしんぼう" },
  { id: "brave", label: "ゆうかん" },
  { id: "relaxed", label: "のんびり" },
  { id: "playful", label: "いたずらっこ" },
];

export const DEFAULT_PERSONALITY: PersonalityId = "hungry";

export function isPersonalityId(value: unknown): value is PersonalityId {
  return PERSONALITIES.some((item) => item.id === value);
}
