import type { UsageEntitlement } from "@/lib/types";

export const FREE_TRIAL_LIMIT = 3;

export function createEntitlement(
  usedCount: number,
  planTier: UsageEntitlement["planTier"],
): UsageEntitlement {
  return {
    freeTrialUsed: usedCount >= FREE_TRIAL_LIMIT,
    freeTrialLimit: FREE_TRIAL_LIMIT,
    usedCount,
    planTier,
  };
}

/** 「もう1回つくれるか」の唯一の判定。画面とサーバーの両方がこれを使う。 */
export function canCreateDance(entitlement: UsageEntitlement): boolean {
  if (entitlement.planTier === "pro_preview") return true;
  return entitlement.usedCount < entitlement.freeTrialLimit;
}

export function remainingFreeCount(entitlement: UsageEntitlement): number {
  return Math.max(0, entitlement.freeTrialLimit - entitlement.usedCount);
}
