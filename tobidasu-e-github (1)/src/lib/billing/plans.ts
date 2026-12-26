export type PlanId = "ticket" | "monthly" | "forever";

export interface Plan {
  id: PlanId;
  name: string;
  billing: string;
  summary: string;
}

/** 有料プランの案内を画面に出すか。決済と、回数・希望を残せる UsageStore がそろうまでは false にしておく。 */
export const PLANS_VISIBLE: boolean = false;

/** 価格は未定のため持たせていない。決まったら priceLabel などをここに足す。 */
export const PLANS: readonly Plan[] = [
  { id: "ticket", name: "かいすうけん", billing: "追加クレジット", summary: "つくりたいときに、必要な回数だけ" },
  { id: "monthly", name: "まいつきプラン", billing: "サブスク", summary: "毎月、何枚でもつくれる" },
  { id: "forever", name: "ずっとプラン", billing: "買い切り", summary: "一度の購入で、ずっとつくれる" },
];

export function isPlanId(value: unknown): value is PlanId {
  return PLANS.some((plan) => plan.id === value);
}
