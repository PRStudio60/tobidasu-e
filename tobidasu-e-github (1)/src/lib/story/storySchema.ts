import type { StoryAnimation, StoryPage, StoryTheme } from "@/lib/types";

export const STORY_PAGE_COUNT = 4;
export const STORY_ANIMATIONS = ["walk", "hop", "sway", "shake", "grow", "sleep"] as const satisfies readonly StoryAnimation[];
export const STORY_THEMES = ["morning", "forest", "storm", "party", "night"] as const satisfies readonly StoryTheme[];
/** 絵本に出してよい絵文字。生成された文章でも、この中からしか使わない。 */
export const STORY_EMOJIS = [
  "🌸", "🌳", "🍃", "🍄", "⛰️", "🌊", "☀️", "☁️", "🌈", "⚡", "❄️", "⭐", "🌙",
  "🍎", "🍙", "🍰", "🎂", "🍩", "🐤", "🐻", "🐰", "🐟", "🦋", "🎈", "🎁", "🎵", "🧺", "🏠",
] as const;

const MAX_TEXT_LENGTH = 80;

function isStoryPage(value: unknown, name: string): value is StoryPage {
  if (typeof value !== "object" || value === null) return false;
  const page = value as Record<string, unknown>;
  if (typeof page.text !== "string") return false;
  const text = page.text.trim();
  return (
    text.length > 0 &&
    text.length <= MAX_TEXT_LENGTH &&
    // 名前以外に漢字があれば、幼児向けの文章ではない
    !/\p{Script=Han}/u.test(text.replaceAll(name, "")) &&
    STORY_ANIMATIONS.some((item) => item === page.animation) &&
    STORY_THEMES.some((item) => item === page.bgTheme) &&
    STORY_EMOJIS.some((item) => item === page.emoji)
  );
}

/** そのまま表示してよい4ページかを確かめる。サーバーと画面の両方で使う。 */
export function isStory(value: unknown, name: string): value is StoryPage[] {
  return (
    Array.isArray(value) &&
    value.length === STORY_PAGE_COUNT &&
    value.every((page) => isStoryPage(page, name))
  );
}
