import { isPlanId } from "@/lib/billing/plans";
import { getDeviceId } from "@/lib/server/device";
import { readJson } from "@/lib/server/readJson";
import { getUsageStore } from "@/lib/server/usageStore";

export async function POST(request: Request) {
  const { planId } = await readJson(request);
  if (!isPlanId(planId)) {
    return Response.json({ error: "invalid planId" }, { status: 400 });
  }
  await getUsageStore().recordInterest(await getDeviceId(), planId);
  return Response.json({ ok: true });
}
