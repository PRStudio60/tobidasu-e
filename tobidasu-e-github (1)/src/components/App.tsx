"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { canCreateDance } from "@/lib/billing/entitlement";
import { recordStep } from "@/lib/client/analytics";
import { consumeDance, fetchEntitlement, resetForTest } from "@/lib/client/entitlementClient";
import { fetchStory } from "@/lib/client/storyClient";
import { deleteWork, listWorks, saveWork } from "@/lib/client/workStore";
import { createId } from "@/lib/id";
import { loadFileToCanvas } from "@/lib/image/loadImage";
import type { DancePresetId, EntitlementResponse, PopArtItem, StoryPage, UsageEntitlement } from "@/lib/types";
import { automaticTitle } from "@/lib/workName";
import { EditScreen } from "./EditScreen";
import { HomeScreen } from "./HomeScreen";
import { PlanModal } from "./PlanModal";
import { PlayScreen } from "./PlayScreen";

type View =
  | { name: "home" }
  | { name: "edit"; key: string; photo: HTMLCanvasElement }
  | { name: "play"; work: PopArtItem };

const MESSAGE_MILLISECONDS = 4500;

export function App() {
  const [view, setView] = useState<View>({ name: "home" });
  const viewRef = useRef(view);
  const [works, setWorks] = useState<PopArtItem[]>([]);
  const [account, setAccount] = useState<EntitlementResponse | null>(null);
  const [plansOpen, setPlansOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const entitlement = account?.entitlement ?? null;
  // 取得前は止めない。最終判定は「まほうを かけるよ！」のときにサーバーが行う
  const locked = entitlement !== null && !canCreateDance(entitlement);

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  useEffect(() => {
    listWorks()
      .then(setWorks)
      .catch((error: unknown) => console.warn("[works] 保存した作品を読み込めません。", error));
    fetchEntitlement()
      .then(setAccount)
      .catch((error: unknown) => console.warn("[entitlement] 残り回数を取得できません。", error));
  }, []);

  // スマホの「戻る」で、アプリを閉じずにホームへ戻す
  useEffect(() => {
    const goHome = () => {
      setView({ name: "home" });
      setPlansOpen(false);
    };
    window.addEventListener("popstate", goHome);
    return () => window.removeEventListener("popstate", goHome);
  }, []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), MESSAGE_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [message]);

  const openView = (next: View) => {
    if (viewRef.current.name === "home") window.history.pushState(null, "");
    window.scrollTo(0, 0);
    setMessage(null);
    setView(next);
  };

  const goBack = () => window.history.back();
  const showPlans = () => setPlansOpen(true);

  /** 無料分を使い切っているのに、作ろうとしたとき。 */
  const showLimit = () => {
    recordStep("limit");
    showPlans();
  };

  const pickPhoto = async (file: File) => {
    try {
      const photo = await loadFileToCanvas(file);
      openView({ name: "edit", key: createId(), photo });
    } catch {
      setMessage("この しゃしんは ひらけなかったよ。べつの しゃしんを えらんでね。");
    }
  };

  const createDance = async (work: PopArtItem) => {
    let usedCount: number;
    try {
      const result = await consumeDance(work.id);
      setAccount(result);
      if (!result.allowed) {
        showLimit();
        return;
      }
      usedCount = result.entitlement.usedCount;
    } catch {
      setMessage("つうしん できなかったよ。もういちど おしてね。");
      return;
    }
    recordStep(`made-${usedCount}`);
    setWorks((current) => [work, ...current.filter((item) => item.id !== work.id)]);
    openView({ name: "play", work });
    // 保存は裏で行い、終わるのを待たずに踊らせる
    saveWork(work).catch(() => setMessage("この たんまつには ほぞん できなかったよ。"));
  };

  const changePreset = (work: PopArtItem, preset: DancePresetId) => {
    const updated = { ...work, preset };
    setView({ name: "play", work: updated });
    setWorks((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    saveWork(updated).catch((error: unknown) => console.warn("[works] 踊りの設定を保存できません。", error));
  };

  const renameWork = (work: PopArtItem, title: string) => {
    // 保存してあるお話には前の名前が入っているので、次のおでかけで作り直す
    const updated: PopArtItem = { ...work, title, story: undefined };
    setView({ name: "play", work: updated });
    setWorks((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    saveWork(updated).catch(() => setMessage("なまえを ほぞん できなかったよ。"));
  };

  /**
   * お話の4ページを用意する。無料回数には関係しない。
   * 通信が失敗しても fetchStory が必ず4ページ返す。null は、待つ間に画面を離れたとき。
   */
  const prepareStory = async (work: PopArtItem): Promise<StoryPage[] | null> => {
    const story = work.story ? null : await fetchStory(work);
    // 待っている間にホームへ戻ったり、作品を消したり、名前を変えたりしていたら何もしない
    const current = viewRef.current;
    if (current.name !== "play" || current.work.id !== work.id || current.work.title !== work.title) return null;
    const pages = work.story ?? story?.pages ?? [];
    if (story?.source === "ai") {
      const latest = { ...current.work, story: pages };
      setView({ name: "play", work: latest });
      setWorks((items) => items.map((item) => (item.id === latest.id ? latest : item)));
      saveWork(latest).catch((error: unknown) => console.warn("[works] お話を保存できません。", error));
    }
    return pages;
  };

  const removeWork = async (work: PopArtItem) => {
    try {
      await deleteWork(work.id);
      setWorks((current) => current.filter((item) => item.id !== work.id));
      goBack();
    } catch {
      setMessage("けせなかったよ。もういちど おしてね。");
    }
  };

  const resetUsage = async (planTier: UsageEntitlement["planTier"]) => {
    try {
      setAccount(await resetForTest(planTier));
      setPlansOpen(false);
      setMessage(planTier === "free" ? "【テスト用】無料回数をリセットしました" : "【テスト用】有料状態にしました");
    } catch {
      setMessage("【テスト用】リセットに失敗しました");
    }
  };

  const showMessage = useCallback((text: string) => setMessage(text), []);

  return (
    <>
      {view.name === "home" && (
        <HomeScreen
          works={works}
          entitlement={entitlement}
          testToolsEnabled={account?.testToolsEnabled ?? false}
          locked={locked}
          onLocked={showLimit}
          onPick={pickPhoto}
          onOpen={(work) => openView({ name: "play", work })}
          onShowPlans={showPlans}
        />
      )}
      {view.name === "edit" && (
        <EditScreen
          key={view.key}
          photo={view.photo}
          defaultTitle={automaticTitle(works.length + 1)}
          locked={locked}
          onLocked={showLimit}
          onRetake={pickPhoto}
          onBack={goBack}
          onDance={createDance}
          onMessage={showMessage}
        />
      )}
      {view.name === "play" && (
        <PlayScreen
          key={view.work.id}
          work={view.work}
          works={works}
          locked={locked}
          onLocked={showLimit}
          onRetake={pickPhoto}
          onBack={goBack}
          onPresetChange={(preset) => changePreset(view.work, preset)}
          onRename={(title) => renameWork(view.work, title)}
          onDelete={() => removeWork(view.work)}
          onPrepareStory={() => prepareStory(view.work)}
          onMessage={showMessage}
        />
      )}
      {plansOpen && (
        <PlanModal
          entitlement={entitlement}
          testToolsEnabled={account?.testToolsEnabled ?? false}
          onClose={() => setPlansOpen(false)}
          onTestReset={resetUsage}
        />
      )}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-20 z-20 flex justify-center">
        {message && (
          <p className="break-keep rounded-2xl bg-paper px-5 py-3 text-center font-bold text-ink shadow-lg">{message}</p>
        )}
      </div>
    </>
  );
}
