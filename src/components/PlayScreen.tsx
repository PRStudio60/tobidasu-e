"use client";

import { useEffect, useRef, useState } from "react";
import { bgm } from "@/lib/audio/bgm";
import { DANCE_BGM } from "@/lib/audio/bgmPresets";
import { readBgmSettings } from "@/lib/audio/bgmSettings";
import { recordStep } from "@/lib/client/analytics";
import { canNarrate, unlockNarration } from "@/lib/client/narration";
import type { DanceEngine, StageLayout } from "@/lib/dance/engine";
import { DANCE_PRESETS } from "@/lib/dance/presets";
import { loadImage } from "@/lib/image/loadImage";
import { DEFAULT_PERSONALITY } from "@/lib/story/personalities";
import { createClip } from "@/lib/share/recordClip";
import type { DancePresetId, PopArtItem, StoryPage } from "@/lib/types";
import {
  createPersonalStory,
  createScriptedStory,
  MAX_WALK_FRIENDS,
  PERSONAL_STORY,
  storyBag,
  type WalkStory,
  type WalkStoryId,
} from "@/lib/walk/walkStories";
import { hasOwnName } from "@/lib/workName";
import {
  BackIcon,
  CameraIcon,
  DANCE_ICONS,
  PencilIcon,
  ShareIcon,
  TiltIcon,
  TrashIcon,
  VoiceOffIcon,
  VoiceOnIcon,
} from "./icons";
import { NameDialog } from "./NameDialog";
import { PictureButton } from "./PictureButton";
import { ShareDialog } from "./ShareDialog";
import { SoundPanel } from "./SoundPanel";
import { StageCanvas, type StagePicture } from "./StageCanvas";
import { StoryPicker } from "./StoryPicker";
import { StoryScreen } from "./StoryScreen";
import { useCompanions } from "./useCompanions";

const PLAY_LAYOUT: StageLayout = { floor: 0.645, spriteHeight: 0.38, lightsTop: 74 };

/** iOSだけにある、傾きセンサーの許可を求めるAPI。 */
type OrientationPermissionApi = { requestPermission?: () => Promise<PermissionState> };

type SensorState = "off" | "needs-permission" | "on";

/** ダンス中 / お話の準備中(その場で足ぶみ) / おさんぽ中。run はおでかけごとに変わる番号。 */
type StoryState = { phase: "none" } | { phase: "preparing" } | { phase: "walking"; story: WalkStory; run: number };

interface PlayScreenProps {
  work: PopArtItem;
  /** 保存済みの全作品(新しい順)。おさんぽの仲間を選ぶのに使う。 */
  works: PopArtItem[];
  locked: boolean;
  onLocked: () => void;
  onRetake: (file: File) => void;
  onBack: () => void;
  onPresetChange: (preset: DancePresetId) => void;
  onRename: (title: string) => void;
  onDelete: () => void;
  /** お話の4ページを返す。待つ間に画面を離れたときは null。 */
  onPrepareStory: () => Promise<StoryPage[] | null>;
  onMessage: (message: string) => void;
}

export function PlayScreen({
  work,
  works,
  locked,
  onLocked,
  onRetake,
  onBack,
  onPresetChange,
  onRename,
  onDelete,
  onPrepareStory,
  onMessage,
}: PlayScreenProps) {
  const [picture, setPicture] = useState<StagePicture | null>(null);
  const [sensor, setSensor] = useState<SensorState>("off");
  const [story, setStory] = useState<StoryState>({ phase: "none" });
  const [picking, setPicking] = useState(false);
  /** 名前を決める画面。story は、決めたらそのままお話を選ぶ画面へ進む。 */
  const [naming, setNaming] = useState<"rename" | "story" | null>(null);
  const [sharing, setSharing] = useState(false);
  const [voice, setVoice] = useState(true);
  const companions = useCompanions(works, MAX_WALK_FRIENDS, work);
  const engineRef = useRef<DanceEngine | null>(null);
  const storyRequest = useRef(0);

  useEffect(() => {
    let active = true;
    loadImage(work.imageDataUrl)
      .then((image) => {
        if (active) setPicture({ source: image, width: image.naturalWidth, height: image.naturalHeight });
      })
      .catch(() => {
        if (active) onMessage("えを ひらけなかったよ。");
      });
    return () => {
      active = false;
    };
  }, [work.imageDataUrl, onMessage]);

  useEffect(() => {
    const { muted, volume } = readBgmSettings();
    bgm.setMuted(muted);
    bgm.setVolume(volume);
    bgm.play(DANCE_BGM);
    return () => bgm.stop();
  }, []);

  useEffect(() => {
    if (!("DeviceOrientationEvent" in window)) return;
    const api = DeviceOrientationEvent as unknown as OrientationPermissionApi;
    setSensor(api.requestPermission ? "needs-permission" : "on");
  }, []);

  const enableSensor = async () => {
    const api = DeviceOrientationEvent as unknown as OrientationPermissionApi;
    const permission = await api.requestPermission?.().catch(() => "denied" as const);
    if (permission === "granted") {
      setSensor("on");
      onMessage("スマホを かたむけてみて！");
    } else {
      setSensor("off");
      onMessage("ゆびで なぞっても かたむくよ。");
    }
  };

  /** お話を始める。文章・景色・音楽は、ここで同時に切り替わる。 */
  const startStory = async (id: WalkStoryId) => {
    unlockNarration(); // iOSで声を出すため、タップ直後に呼ぶ
    setPicking(false);
    recordStep("story");
    const request = ++storyRequest.current;
    if (id !== "personal") {
      const scripted = createScriptedStory(id, work.title, companions);
      engineRef.current?.prepareWalk(scripted.theme);
      bgm.play(scripted.bgm);
      setStory({ phase: "walking", story: scripted, run: request });
      return;
    }
    setStory({ phase: "preparing" });
    engineRef.current?.prepareWalk(PERSONAL_STORY.theme);
    bgm.play(PERSONAL_STORY.bgm);
    const pages = await onPrepareStory();
    // 準備中に「もどる」が押されていたら出発しない
    if (pages && request === storyRequest.current) {
      setStory({ phase: "walking", story: createPersonalStory(work.title, work.personality ?? DEFAULT_PERSONALITY, pages), run: request });
    }
  };

  const startRandomStory = () => startStory(storyBag.next());

  const startChosenStory = (id: WalkStoryId) => {
    storyBag.take(id);
    void startStory(id);
  };

  /** お話では主役を名前で呼ぶので、まだ名前がなければ先に決めてもらう。 */
  const openStories = () => {
    if (hasOwnName(work.title)) setPicking(true);
    else setNaming("story");
  };

  const saveName = (name: string) => {
    if (name !== work.title) onRename(name);
    setPicking(naming === "story");
    setNaming(null);
  };

  const returnToDance = () => {
    storyRequest.current++;
    setStory({ phase: "none" });
    engineRef.current?.returnToDance();
    bgm.play(DANCE_BGM);
  };

  const makeClip = async (withPhoto: boolean, onProgress: (ratio: number) => void, signal: AbortSignal) => {
    const engine = engineRef.current;
    if (!engine) throw new Error("the stage is not ready");
    bgm.unlock();
    // 写真を読めなくても、踊るところだけの動画にする
    const photo =
      withPhoto && work.originalDataUrl ? await loadImage(work.originalDataUrl).catch(() => null) : null;
    const music = bgm.tap();
    try {
      const source = { stage: engine.view, photo, audio: music?.stream ?? null, replay: () => engine.replayIntro() };
      return await createClip(source, onProgress, signal);
    } finally {
      music?.release();
    }
  };

  const confirmDelete = () => {
    if (window.confirm(`「${work.title}」を けしますか？ もとには もどせません。`)) onDelete();
  };

  const roundButton = "cut-button cut-paper size-13 rounded-full";

  return (
    <main className="fixed inset-0 overflow-hidden bg-night">
      <StageCanvas
        picture={picture}
        preset={work.preset}
        layout={PLAY_LAYOUT}
        music={bgm}
        useSensor={sensor === "on"}
        className="touch-none"
        label={`「${work.title}」が ${story.phase === "none" ? "とびだして おどっています" : "おさんぽを しています"}`}
        engineRef={engineRef}
      />
      {story.phase === "walking" && (
        <StoryScreen
          key={story.run}
          story={story.story}
          engineRef={engineRef}
          voice={voice}
          onRandom={startRandomStory}
          onDance={returnToDance}
          onHome={onBack}
        />
      )}

      {story.phase === "walking" && <div key={`curtain-${story.run}`} aria-hidden="true" className="story-curtain" />}

      <header className="absolute inset-x-0 top-0 flex items-center gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={story.phase === "none" ? onBack : returnToDance}
          className={roundButton}
          aria-label={story.phase === "none" ? "ホームに もどる" : "おさんぽを やめる"}
        >
          <BackIcon className="size-7" />
        </button>
        <h1 className="flex min-w-0 flex-1 justify-center font-display text-xl [text-shadow:0_2px_6px_#0c2a33]">
          {story.phase === "none" ? (
            <button
              type="button"
              onClick={() => setNaming("rename")}
              className="flex min-h-12 min-w-0 items-center gap-1.5"
              aria-label={`${work.title}（なまえを かえる）`}
            >
              <span className="truncate">{work.title}</span>
              <PencilIcon className="size-5" />
            </button>
          ) : (
            <span className="truncate">{work.title}</span>
          )}
        </h1>
        {story.phase !== "none" && canNarrate() && (
          <button
            type="button"
            onClick={() => setVoice(!voice)}
            aria-pressed={voice}
            className={roundButton}
            aria-label="よみあげ"
          >
            {voice ? <VoiceOnIcon className="size-7" /> : <VoiceOffIcon className="size-7" />}
          </button>
        )}
        {story.phase === "none" && sensor === "needs-permission" && (
          <button type="button" onClick={enableSensor} className={roundButton} aria-label="スマホを かたむけて あそぶ">
            <TiltIcon className="size-7" />
          </button>
        )}
        <SoundPanel buttonClassName={roundButton} />
      </header>

      {story.phase === "preparing" && (
        <p
          role="status"
          className="absolute inset-x-0 bottom-12 text-center font-display text-2xl [text-shadow:0_2px_6px_#0c2a33]"
        >
          おさんぽの じゅんび ちゅう…
        </p>
      )}

      {story.phase === "none" && (
        <div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-lg flex-col gap-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => setSharing(true)}
            className="cut-button cut-gold -mb-1 min-h-12 self-end rounded-full px-5 text-lg"
          >
            <ShareIcon />
            シェア
          </button>
          <div className="grid grid-cols-4 gap-2.5" role="group" aria-label="おどりを えらぶ">
            {DANCE_PRESETS.map(({ id, label }) => {
              const Icon = DANCE_ICONS[id];
              const selected = id === work.preset;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onPresetChange(id)}
                  className={`cut-button min-h-20 flex-col gap-1! rounded-2xl px-1 text-[0.8125rem] ${selected ? "cut-gold" : "cut-paper"}`}
                >
                  <Icon className="size-8" />
                  {label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={openStories}
              className="cut-button cut-felt min-h-14 flex-1 break-keep rounded-2xl px-2 text-[clamp(1.0625rem,5vw,1.375rem)]"
            >
              おさんぽに でかける！
            </button>
            <PictureButton
              camera
              locked={locked}
              onLocked={onLocked}
              onPick={onRetake}
              className="cut-button cut-paper size-14 rounded-2xl"
            >
              <CameraIcon className="size-7" />
              <span className="sr-only">べつの えを とる</span>
            </PictureButton>
            <button
              type="button"
              onClick={confirmDelete}
              className="grid size-14 place-items-center rounded-2xl bg-night text-snow"
              aria-label="この さくひんを けす"
            >
              <TrashIcon />
            </button>
          </div>
        </div>
      )}

      {sharing && (
        <ShareDialog
          hasPhoto={Boolean(work.originalDataUrl)}
          locked={locked}
          onLocked={onLocked}
          onRetake={onRetake}
          onMake={makeClip}
          onClose={() => setSharing(false)}
        />
      )}
      {naming && <NameDialog title={work.title} onSave={saveName} onClose={() => setNaming(null)} />}
      {picking && (
        <StoryPicker
          heroTitle={work.title}
          onRandom={startRandomStory}
          onPick={startChosenStory}
          onClose={() => setPicking(false)}
        />
      )}
    </main>
  );
}
