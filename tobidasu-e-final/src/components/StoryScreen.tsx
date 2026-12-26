"use client";

import { useCallback, useEffect, useState, type PointerEvent, type RefObject } from "react";
import { bgm } from "@/lib/audio/bgm";
import { narrate } from "@/lib/client/narration";
import type { DanceEngine } from "@/lib/dance/engine";
import { createShuffleBag } from "@/lib/client/shuffleBag";
import { REACTION_IDS } from "@/lib/dance/reactions";
import type { WalkStory } from "@/lib/walk/walkStories";
import { BackIcon, DiceIcon, NextIcon, PauseIcon, PlayIcon } from "./icons";

type Phase = "walking" | "talking" | "goal";

/** 5種類を1回ずつ出し終えるまで、同じ反応は出ない。 */
const reactions = createShuffleBag(REACTION_IDS);

interface StoryScreenProps {
  story: WalkStory;
  engineRef: RefObject<DanceEngine | null>;
  /** 読み上げの声を出すか。 */
  voice: boolean;
  /** 別のお話を、おまかせで始める。 */
  onRandom: () => void;
  onDance: () => void;
  onHome: () => void;
}

/**
 * ダンスの舞台の上に重ねる、おさんぽストーリーの操作と吹き出し。
 * 景色とキャラの動きは DanceEngine が描き、ここは「歩く → 話す → 次へ」の進行を受け持つ。
 */
export function StoryScreen({ story, engineRef, voice, onRandom, onDance, onHome }: StoryScreenProps) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("walking");
  const [paused, setPaused] = useState(false);
  const [anchor, setAnchor] = useState({ x: 0.5, bottom: 0.59 });
  const { pages } = story;
  const page = pages[index];

  const startTalking = useCallback(() => {
    if (engineRef.current) setAnchor(engineRef.current.bubbleAnchor());
    setPhase("talking");
  }, [engineRef]);

  useEffect(() => {
    engineRef.current?.setStory(story);
    engineRef.current?.walkTo(0, startTalking);
  }, [engineRef, story, startTalking]);

  // 声が聞こえるよう、話している間だけ音楽を小さくする
  const quiet = voice && phase === "talking" && !paused;
  useEffect(() => {
    bgm.setQuiet(quiet);
    return () => bgm.setQuiet(false);
  }, [quiet]);

  // 画面の向きや大きさが変わったら、吹き出しを頭の上に置き直す
  useEffect(() => {
    if (phase !== "talking") return;
    const place = () => {
      if (engineRef.current) setAnchor(engineRef.current.bubbleAnchor());
    };
    const observer = new ResizeObserver(place);
    observer.observe(document.documentElement);
    return () => observer.disconnect();
  }, [engineRef, phase]);

  const goTo = (next: number) => {
    setPaused(false);
    engineRef.current?.setWalkPaused(false);
    if (next >= pages.length) {
      setPhase("goal");
      engineRef.current?.finishWalk();
      return;
    }
    setIndex(next);
    setPhase("walking");
    engineRef.current?.walkTo(next, startTalking);
  };

  // 話し終えたら自動で次へ。一時停止や声の切り替えのあとは、そのページを最初から読み直す
  useEffect(() => {
    if (phase !== "talking" || paused) return;
    return narrate(page.text, voice, () => goTo(index + 1));
    // goTo は毎回作られるが、使うのは index と phase が決まった時点のものでよい
  }, [phase, paused, voice, index, page.text]);

  // 画面を閉じたり別のアプリに移ったりしたら止め、戻ったときに自分で再開できるようにする
  useEffect(() => {
    if (phase === "goal") return;
    const pauseWhenHidden = () => {
      if (!document.hidden) return;
      setPaused(true);
      engineRef.current?.setWalkPaused(true);
    };
    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () => document.removeEventListener("visibilitychange", pauseWhenHidden);
  }, [engineRef, phase]);

  const togglePause = () => {
    engineRef.current?.setWalkPaused(!paused);
    setPaused(!paused);
  };

  const smallButton = "cut-button cut-paper size-14 rounded-full";

  const react = () => engineRef.current?.react(reactions.next());
  // 小さな指でも反応させたいので、絵の上だけでなく画面のどこを押してもよい
  const stage = (
    <button
      type="button"
      onPointerDown={(event: PointerEvent) => event.isPrimary && event.button === 0 && react()}
      onClick={(event) => event.detail === 0 && react()} // キーボードや読み上げ機能からの操作
      className="absolute inset-0 h-full w-full cursor-pointer -outline-offset-4"
      aria-label="さわって あそぶ"
    />
  );

  if (phase === "goal") {
    return (
      <>
        {stage}
        <section className="absolute inset-x-0 bottom-0 mx-auto flex max-w-lg flex-col gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={onRandom} className="cut-button cut-gold min-h-14 break-keep rounded-2xl px-3 text-[clamp(1rem,5vw,1.25rem)]">
            <DiceIcon className="size-7" />
            おまかせで つぎの おはなし
          </button>
          <div className="grid grid-cols-3 gap-2.5">
            <button type="button" onClick={() => goTo(0)} className="cut-button cut-paper min-h-14 break-keep rounded-2xl px-1 text-base">
              もういっかい
            </button>
            <button type="button" onClick={onDance} className="cut-button cut-felt min-h-14 break-keep rounded-2xl px-1 text-base">
              ダンスに もどる
            </button>
            <button type="button" onClick={onHome} className="cut-button cut-paper min-h-14 break-keep rounded-2xl px-1 text-base">
              ホームに もどる
            </button>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      {stage}
      {phase === "walking" && index === 0 && (
        <p className="story-bubble pointer-events-none absolute inset-x-4 top-24 text-center font-display text-[clamp(1.5rem,7vw,2.25rem)] leading-snug break-keep [text-shadow:0_2px_8px_#0c2a33,0_0_3px_#0c2a33]">
          {story.title}
        </p>
      )}
      {phase === "talking" && (
        <div
          className="pointer-events-none absolute inset-x-4 top-[4.75rem] flex flex-col items-center [justify-content:safe_flex-end]"
          style={{ bottom: `${anchor.bottom * 100}%` }}
        >
          <p
            key={index}
            aria-live="polite"
            className={`story-bubble relative max-w-md break-keep rounded-3xl bg-paper px-5 py-3.5 text-center font-display leading-relaxed text-ink shadow-[0_6px_16px_rgb(4_20_24/0.35)] wrap-anywhere ${
              page.text.length > 48 ? "text-base" : "text-[clamp(1.0625rem,5vw,1.375rem)]"
            }`}
          >
            {page.text}
          </p>
          <span
            aria-hidden="true"
            className="absolute top-full -translate-x-1/2 border-x-[11px] border-t-[15px] border-x-transparent border-t-paper"
            style={{ left: `${anchor.x * 100}%` }}
          />
        </div>
      )}
      <nav
        aria-label="おさんぽ"
        className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto flex max-w-lg items-center justify-between px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] *:pointer-events-auto"
      >
        <button type="button" onClick={() => goTo(index - 1)} disabled={index === 0} className={smallButton} aria-label="まえの ばめん">
          <BackIcon />
        </button>
        <div className="flex items-center gap-4 rounded-full bg-night/85 py-1.5 pl-5 pr-1.5">
          <span className="flex gap-2.5" role="img" aria-label={`${pages.length}ばめんの うち ${index + 1}ばんめ`}>
            {pages.map((_, position) => (
              <span key={position} className={`size-3 rounded-full ${position <= index ? "bg-gold" : "bg-snow/35"}`} />
            ))}
          </span>
          <button
            type="button"
            onClick={togglePause}
            className="grid size-11 place-items-center rounded-full bg-paper text-ink"
            aria-label={paused ? "つづきを みる" : "とめる"}
          >
            {paused ? <PlayIcon /> : <PauseIcon />}
          </button>
        </div>
        <button type="button" onClick={() => goTo(index + 1)} className={smallButton} aria-label="つぎの ばめん">
          <NextIcon />
        </button>
      </nav>
    </>
  );
}
