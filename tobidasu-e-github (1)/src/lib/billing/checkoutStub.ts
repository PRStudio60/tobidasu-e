import type { PlanId } from "./plans";

export type CheckoutResult =
  /** 決済ページへ移動する(将来のStripe Checkoutなど) */
  | { kind: "redirect"; url: string }
  /** 希望だけ受け付けた(MVPのモック) */
  | { kind: "interest_recorded" };

export type StartCheckout = (planId: PlanId) => Promise<CheckoutResult>;

/**
 * 課金フックのスタブ。決済は行わず、どのプランが希望されたかだけを記録する。
 * 本番では同じ StartCheckout 型の関数を作り、下の startCheckout を差し替える。
 */
export const checkoutStub: StartCheckout = async (planId) => {
  const response = await fetch("/api/interest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ planId }),
  });
  if (!response.ok) throw new Error(`interest request failed: ${response.status}`);
  return { kind: "interest_recorded" };
};

export const startCheckout: StartCheckout = checkoutStub;
