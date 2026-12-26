import type { ConsumeResponse, EntitlementResponse, UsageEntitlement } from "@/lib/types";

const JSON_HEADERS = { "Content-Type": "application/json" };
/** 応答がないまま待ち続けないための上限。 */
const TIMEOUT_MILLISECONDS = 6000;
const CONSUME_ATTEMPTS = 2;

export async function fetchEntitlement(): Promise<EntitlementResponse> {
  const response = await fetch("/api/entitlement", {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MILLISECONDS),
  });
  if (!response.ok) throw new Error(`entitlement request failed: ${response.status}`);
  return (await response.json()) as EntitlementResponse;
}

/**
 * 1回分を消費する。無料分を使い切っていれば allowed: false が返る(HTTP 402)。
 * 失敗したら1回だけ自動でやり直す。同じ workId なので二重には消費されない。
 */
export async function consumeDance(workId: string): Promise<ConsumeResponse> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await requestConsume(workId);
    } catch (error) {
      if (attempt >= CONSUME_ATTEMPTS) throw error;
    }
  }
}

async function requestConsume(workId: string): Promise<ConsumeResponse> {
  const response = await fetch("/api/entitlement/consume", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ workId }),
    signal: AbortSignal.timeout(TIMEOUT_MILLISECONDS),
  });
  if (!response.ok && response.status !== 402) {
    throw new Error(`consume request failed: ${response.status}`);
  }
  return (await response.json()) as ConsumeResponse;
}

/** 【テスト用】回数とプランを初期化する。 */
export async function resetForTest(planTier: UsageEntitlement["planTier"]): Promise<EntitlementResponse> {
  const response = await fetch("/api/entitlement/test", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ planTier }),
    signal: AbortSignal.timeout(TIMEOUT_MILLISECONDS),
  });
  if (!response.ok) throw new Error(`reset request failed: ${response.status}`);
  return (await response.json()) as EntitlementResponse;
}
