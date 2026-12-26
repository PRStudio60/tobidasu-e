import { DEFAULT_PERSONALITY } from "@/lib/story/personalities";
import { isStory } from "@/lib/story/storySchema";
import { createTemplateStory } from "@/lib/story/templates";
import type { PopArtItem, StoryResponse } from "@/lib/types";

const TIMEOUT_MILLISECONDS = 10_000;

/** 名前を付けていない作品(「さくひん 1」など)は、お話の中では「このこ」と呼ぶ。 */
function heroName(title: string): string {
  return /^さくひん \d+$/.test(title) ? "このこ" : title;
}

/** お話を取り寄せる。通信が失敗しても例外にせず、端末内のテンプレートで必ず4ページ返す。 */
export async function fetchStory(work: PopArtItem): Promise<StoryResponse> {
  const name = heroName(work.title);
  const personality = work.personality ?? DEFAULT_PERSONALITY;
  try {
    const response = await fetch("/api/story", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workId: work.id, name, personality }),
      signal: AbortSignal.timeout(TIMEOUT_MILLISECONDS),
    });
    if (!response.ok) throw new Error(`story request failed: ${response.status}`);
    const story = (await response.json()) as StoryResponse;
    if (!isStory(story.pages, name)) throw new Error("story response is invalid");
    return story;
  } catch (error) {
    console.warn("[story] 用意してあるお話に切り替えます。", error);
    return { pages: createTemplateStory(name, personality), source: "template" };
  }
}
