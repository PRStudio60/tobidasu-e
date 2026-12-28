"use client";

import { useEffect, useState } from "react";
import { remainingFreeCount } from "@/lib/billing/entitlement";
import { PLANS_VISIBLE } from "@/lib/billing/plans";
import { recordStep } from "@/lib/client/analytics";
import type { StageLayout } from "@/lib/dance/engine";
import { createSampleSprite } from "@/lib/image/sampleDrawing";
import type { PopArtItem, UsageEntitlement } from "@/lib/types";
import cat from "./cat.jpg";
import { AlbumIcon, CameraIcon } from "./icons";
import { InAppNotice } from "./InAppNotice";
import { PictureButton } from "./PictureButton";
import { StageCanvas, type StagePicture } from "./StageCanvas";
import { useCompanions } from "./useCompanions";

const HOME_LAYOUT: StageLayout = { floor: 0.82, spriteHeight: 0.42, lightsTop: 6 };
/** 一緒に踊る作品の上限。せまい画面では、このうち新しい4枚が出る。 */
const MAX_COMPANIONS = 6;

interface HomeScreenProps {
  works: PopArtItem[];
  entitlement: UsageEntitlement | null;
  testToolsEnabled: boolean;
  locked: boolean;
  onLocked: () => void;
  onPick: (file: File) => void;
  onOpen: (work: PopArtItem) => void;
  onShowPlans: () => void;
}

export function HomeScreen({
  works,
  entitlement,
  testToolsEnabled,
  locked,
  onLocked,
  onPick,
  onOpen,
  onShowPlans,
}: HomeScreenProps) {
  const [sample, setSample] = useState<StagePicture | null>(null);
  const companions = useCompanions(works, MAX_COMPANIONS);

  useEffect(() => {
    const sprite = createSampleSprite();
    setSample({ source: sprite, width: sprite.width, height: sprite.height });
  }, []);

  return (
    <main className="mx-auto pb-[max(2rem,env(safe-area-inset-bottom))]">
      <section className="relative h-[66svh] min-h-[400px]">
        <StageCanvas
          picture={sample}
          companions={companions}
          preset="hop"
          layout={HOME_LAYOUT}
          className="touch-pan-y"
          label={
            companions.length > 0
              ? "みほんの トナカイと、いままでの さくひんが いっしょに おどっています"
              : "みほんの トナカイの えが、ほんから とびだして おどっています"
          }
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-linear-to-b from-transparent to-pine" />
        <h1 className="pointer-events-none absolute inset-x-0 top-[max(3.75rem,9svh)] text-center font-display text-[clamp(2rem,10vw,3.5rem)] leading-tight text-paper [text-shadow:0_3px_0_#0c2a33,0_6px_18px_rgb(4_20_24/0.6)]">
          ぼくのとびだす絵
        </h1>
      </section>

      <section className="relative mx-auto -mt-9 flex max-w-md flex-col items-center gap-4 px-5">
        <InAppNotice />
        <PictureButton
          camera
          locked={locked}
          onLocked={onLocked}
          onPick={onPick}
          className="cut-button cut-felt min-h-20 w-full rounded-3xl px-6 text-3xl"
        >
          <CameraIcon className="size-10" />
          えを とる！
        </PictureButton>
        <PictureButton
          locked={locked}
          onLocked={onLocked}
          onPick={onPick}
          className="cut-button cut-paper min-h-14 w-full rounded-2xl px-5 text-lg"
        >
          <AlbumIcon />
          アルバムから えらぶ
        </PictureButton>
        <UsageBadge entitlement={entitlement} testToolsEnabled={testToolsEnabled} onShowPlans={onShowPlans} />
      </section>

      <section className="mx-auto mt-8 max-w-3xl" aria-labelledby="gallery-heading">
        <h2 id="gallery-heading" className="px-5 font-display text-2xl">
          とびだした さくひん
        </h2>
        {works.length === 0 ? (
          <p className="mx-5 mt-3 rounded-2xl border-2 border-dashed border-snow/35 px-5 py-6 text-center text-snow">
            まだ ないよ。えを とったら ここに ならぶよ。
          </p>
        ) : (
          <ul className="flex snap-x gap-4 overflow-x-auto px-5 pb-6 pt-3">
            {works.map((work) => (
              <li key={work.id} className="w-36 shrink-0 snap-start">
                <button
                  type="button"
                  onClick={() => onOpen(work)}
                  className="cut-button cut-paper w-full flex-col rounded-xl p-2 pb-3"
                >
                  <span className="flex h-36 w-full items-center justify-center rounded-lg bg-pine-light p-2">
                    {/* 端末内の data URL なので next/image の最適化は不要 */}
                    <img src={work.imageDataUrl} alt="" className="max-h-full max-w-full object-contain" />
                  </span>
                  <span className="w-full truncate text-base">{work.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mx-auto mt-6 max-w-md px-5 text-sm text-snow">
        おうちの方へ：写真と作品はこの端末のブラウザの中だけに保存され、写真を外部に送ることはありません。おはなしを作るときは、名前と性格だけをサーバーに送ります。使われた回数を知るため、個人を特定しない形で閲覧数を集計しています。ブラウザのデータを消すと作品も消えます。
      </p>
      {/* 子どもが押す大きなボタンとは離して、おうちの方向けの説明のそばに置く。一覧には怖いゲームもある */}
      <a
        href="https://app-lab-tau.vercel.app/?from=tobidasu-e"
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => recordStep("more")}
        className="mx-auto mt-4 flex min-h-14 w-fit items-center gap-3 rounded-full bg-night py-1.5 pl-1.5 pr-5 text-sm text-snow"
      >
        <img src={cat.src} alt="" width={44} height={44} className="rounded-full" />
        <span className="break-keep">
          おうちの方へ：<b>作者のほかのアプリ</b>
          <br />
          怖いゲームもふくまれます
        </span>
      </a>
    </main>
  );
}

function UsageBadge({
  entitlement,
  testToolsEnabled,
  onShowPlans,
}: {
  entitlement: UsageEntitlement | null;
  testToolsEnabled: boolean;
  onShowPlans: () => void;
}) {
  if (!entitlement) return <p className="min-h-11" />;
  const remaining = remainingFreeCount(entitlement);
  const isPro = entitlement.planTier === "pro_preview";
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-center gap-x-4">
      <p className="rounded-full bg-night px-4 py-1.5 text-base font-bold text-gold">
        {isPro ? "プラン おためしちゅう" : remaining > 0 ? `むりょう あと ${remaining}かい` : "むりょうぶんは つかったよ"}
      </p>
      {(PLANS_VISIBLE || testToolsEnabled) && (
        <button type="button" onClick={onShowPlans} className="min-h-11 px-1 text-sm underline underline-offset-4">
          {PLANS_VISIBLE ? "プランについて" : "テスト用メニュー"}
        </button>
      )}
    </div>
  );
}
