import { testToolsEnabled } from "@/lib/server/config";
import { getDeviceId } from "@/lib/server/device";
import { readJson } from "@/lib/server/readJson";
import { getUsageStore } from "@/lib/server/usageStore";
import type { EntitlementResponse } from "@/lib/types";

/** 【テスト用】回数を0に戻し、指定した planTier にする。 */
export async function POST(request: Request) {
  if (!testToolsEnabled()) {
    return Response.json({ error: "test tools are disabled" }, { status: 403 });
  }
  const { planTier } = await readJson(request);
  if (planTier !== "free" && planTier !== "pro_preview") {
    return Response.json({ error: "invalid planTier" }, { status: 400 });
  }
  const entitlement = await getUsageStore().reset(await getDeviceId(), planTier);
  const body: EntitlementResponse = { entitlement, testToolsEnabled: true };
  return Response.json(body);
}
