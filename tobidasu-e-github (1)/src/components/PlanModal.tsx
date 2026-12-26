"use client";

import { useEffect, useRef, useState } from "react";
import { startCheckout } from "@/lib/billing/checkoutStub";
import { canCreateDance, FREE_TRIAL_LIMIT } from "@/lib/billing/entitlement";
import { PLANS, PLANS_VISIBLE, type PlanId } from "@/lib/billing/plans";
import type { UsageEntitlement } from "@/lib/types";
import { CheckIcon, CloseIcon } from "./icons";

interface PlanModalProps {
  entitlement: UsageEntitlement | null;
  testToolsEnabled: boolean;
  onClose: () => void;
  onTestReset: (planTier: UsageEntitlement["planTier"]) => Promise<void>;
}

export function PlanModal({ entitlement, testToolsEnabled, onClose, onTestReset }: PlanModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  const isLocked = entitlement !== null && !canCreateDance(entitlement);

  return (
    <dialog
      ref={dialogRef}
      className="plan-dialog"
      aria-labelledby="plan-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex flex-col gap-5 p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="flex items-start gap-3">
          <div className="flex-1">
            <h2 id="plan-heading" className="break-keep font-display text-2xl leading-snug">
              {isLocked ? "たくさん あそんでくれて ありがとう！" : "むりょうで つくれる かず"}
            </h2>
            <p className="mt-1 break-keep text-ink-soft">
              {isLocked
                ? `むりょうの ${FREE_TRIAL_LIMIT}かいは ぜんぶ つかったよ。つくった さくひんは、なんどでも あそべるよ。`
                : `${FREE_TRIAL_LIMIT}かいまで むりょうで つくれるよ。`}
            </p>
          </div>
          <button type="button" onClick={onClose} className="-mr-2 -mt-1 grid size-12 place-items-center" aria-label="とじる">
            <CloseIcon />
          </button>
        </header>

        {PLANS_VISIBLE ? (
          <PlanChoices />
        ) : (
          <button type="button" onClick={onClose} className="cut-button cut-felt min-h-14 rounded-2xl px-5 text-xl">
            わかった！
          </button>
        )}

        {testToolsEnabled && <TestTools onTestReset={onTestReset} />}
      </div>
    </dialog>
  );
}

/** 有料プランの希望を聞く。PLANS_VISIBLE が true のときだけ出る。 */
function PlanChoices() {
  const [selected, setSelected] = useState<PlanId>("ticket");
  const [status, setStatus] = useState<"idle" | "sending" | "recorded" | "failed">("idle");

  const requestPlan = async () => {
    setStatus("sending");
    try {
      const result = await startCheckout(selected);
      if (result.kind === "redirect") window.location.assign(result.url);
      else setStatus("recorded");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <>
      <section aria-labelledby="parent-heading">
        <h3 id="parent-heading" className="font-bold">
          おうちの方へ：準備中のプラン
        </h3>
        <p className="mt-1 text-sm text-ink-soft">
          価格と開始時期は未定です。気になるプランを選んで、希望を送れます。
        </p>
        <div className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label="プラン">
          {PLANS.map((plan) => (
            <label
              key={plan.id}
              className="flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 border-paper-dark px-4 py-3 has-checked:border-felt has-checked:bg-white has-focus-visible:outline-3 has-focus-visible:outline-gold"
            >
              <input
                type="radio"
                name="plan"
                value={plan.id}
                checked={selected === plan.id}
                onChange={() => {
                  setSelected(plan.id);
                  setStatus("idle");
                }}
                className="size-5 shrink-0 accent-felt"
              />
              <span className="flex-1">
                <span className="block font-display text-lg leading-tight">{plan.name}</span>
                <span className="block text-sm text-ink-soft">{plan.summary}</span>
              </span>
              <span className="text-right text-sm font-bold">{plan.billing}</span>
            </label>
          ))}
        </div>
      </section>

      {status === "recorded" ? (
        <p role="status" className="flex items-start gap-2 rounded-2xl bg-snow px-4 py-3">
          <CheckIcon />
          希望を受け付けました。これは試作版のため、購入や課金は発生していません。
        </p>
      ) : (
        <button
          type="button"
          onClick={requestPlan}
          disabled={status === "sending"}
          className="cut-button cut-felt min-h-14 rounded-2xl px-5 text-xl"
        >
          {status === "sending" ? "送信しています…" : "このプランを希望する"}
        </button>
      )}
      {status === "failed" && (
        <p role="alert" className="text-felt-dark">
          送信できませんでした。通信状態を確認して、もう一度押してください。
        </p>
      )}
    </>
  );
}

function TestTools({ onTestReset }: Pick<PlanModalProps, "onTestReset">) {
  const buttonClass = "min-h-11 flex-1 rounded-xl border-2 border-ink-soft px-3 text-sm font-bold";
  return (
    <section className="rounded-2xl border-2 border-dashed border-ink-soft p-4" aria-labelledby="test-heading">
      <h3 id="test-heading" className="text-sm font-bold">
        テスト用（開発・検証のための操作）
      </h3>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={buttonClass} onClick={() => onTestReset("free")}>
          テスト用：無料回数をリセット
        </button>
        <button type="button" className={buttonClass} onClick={() => onTestReset("pro_preview")}>
          テスト用：有料状態にする
        </button>
      </div>
    </section>
  );
}
