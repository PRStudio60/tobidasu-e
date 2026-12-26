import { testToolsEnabled } from "@/lib/server/config";
import { getDeviceId } from "@/lib/server/device";
import { getUsageStore } from "@/lib/server/usageStore";
import type { EntitlementResponse } from "@/lib/types";

export async function GET() {
  const entitlement = await getUsageStore().get(await getDeviceId());
  const body: EntitlementResponse = { entitlement, testToolsEnabled: testToolsEnabled() };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
