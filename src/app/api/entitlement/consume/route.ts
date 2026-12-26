import { testToolsEnabled } from "@/lib/server/config";
import { getDeviceId } from "@/lib/server/device";
import { readJson } from "@/lib/server/readJson";
import { getUsageStore } from "@/lib/server/usageStore";
import type { ConsumeResponse } from "@/lib/types";

export async function POST(request: Request) {
  const { workId } = await readJson(request);
  if (typeof workId !== "string" || !/^[0-9a-f]{32}$/.test(workId)) {
    return Response.json({ error: "invalid workId" }, { status: 400 });
  }
  const result = await getUsageStore().consume(await getDeviceId(), workId);
  const body: ConsumeResponse = { ...result, testToolsEnabled: testToolsEnabled() };
  return Response.json(body, { status: result.allowed ? 200 : 402 });
}
