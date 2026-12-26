import { getDeviceId } from "@/lib/server/device";
import { readJson } from "@/lib/server/readJson";
import { generateStory, isStoryAiEnabled } from "@/lib/server/storyGenerator";
import { getUsageStore } from "@/lib/server/usageStore";
import { isPersonalityId } from "@/lib/story/personalities";
import { createTemplateStory } from "@/lib/story/templates";
import type { StoryResponse } from "@/lib/types";

const MAX_NAME_LENGTH = 20;

/** お話を返す。無料回数は消費しない。AIが使えない・失敗したときも、必ずテンプレートの4ページを返す。 */
export async function POST(request: Request) {
  const { workId, name, personality } = await readJson(request);
  if (
    typeof workId !== "string" ||
    typeof name !== "string" ||
    name.length === 0 ||
    name.length > MAX_NAME_LENGTH ||
    !isPersonalityId(personality)
  ) {
    return Response.json({ error: "invalid story request" }, { status: 400 });
  }

  const template: StoryResponse = { pages: createTemplateStory(name, personality), source: "template" };
  if (!isStoryAiEnabled()) return Response.json(template);
  try {
    // 有料のAPIなので、この端末で実際に作った作品にだけ、回数を決めて使う
    if (!(await getUsageStore().claimStory(await getDeviceId(), workId))) return Response.json(template);
    const generated: StoryResponse = { pages: await generateStory(name, personality), source: "ai" };
    return Response.json(generated);
  } catch (error) {
    console.warn("[story] テンプレートに切り替えます。", error instanceof Error ? error.message : error);
    return Response.json(template);
  }
}
