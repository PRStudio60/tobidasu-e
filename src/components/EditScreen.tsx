"use client";

import { useEffect, useRef, useState } from "react";
import { bgm } from "@/lib/audio/bgm";
import { createId } from "@/lib/id";
import { getContext, rotateCanvas90 } from "@/lib/image/loadImage";
import { cropToCanvas, processDrawing, type CropRect } from "@/lib/image/processDrawing";
import { DEFAULT_PERSONALITY, PERSONALITIES } from "@/lib/story/personalities";
import type { PersonalityId, PopArtItem } from "@/lib/types";
import { MAX_NAME_LENGTH } from "@/lib/workName";
import { BackIcon, CameraIcon, RotateIcon } from "./icons";
import { CropFrame } from "./CropFrame";
import { PictureButton } from "./PictureButton";

const INITIAL_CROP: CropRect = { x: 0.05, y: 0.05, width: 0.9, height: 0.9 };
const PREVIEW_SIZE = 420;
const OUTPUT_SIZE = 720;

type Step = "photo" | "adjust";

interface EditScreenProps {
  photo: HTMLCanvasElement;
  defaultTitle: string;
  locked: boolean;
  onLocked: () => void;
  onRetake: (file: File) => void;
  onBack: () => void;
  onDance: (work: PopArtItem) => Promise<void>;
  onMessage: (message: string) => void;
}

export function EditScreen({
  photo,
  defaultTitle,
  locked,
  onLocked,
  onRetake,
  onBack,
  onDance,
  onMessage,
}: EditScreenProps) {
  const [source, setSource] = useState(photo);
  const [step, setStep] = useState<Step>("photo");
  const [crop, setCrop] = useState(INITIAL_CROP);
  const [brightness, setBrightness] = useState(1);
  const [cutout, setCutout] = useState(35);
  const [title, setTitle] = useState("");
  const [personality, setPersonality] = useState<PersonalityId>(DEFAULT_PERSONALITY);
  const [busy, setBusy] = useState(false);
  // 通信に失敗して押し直しても、同じIDなら回数は1回しか減らない
  const [workId] = useState(createId);

  const rotate = () => {
    setSource(rotateCanvas90(source));
    setCrop(INITIAL_CROP);
  };

  const goToStep = (next: Step) => {
    setStep(next);
    window.scrollTo(0, 0);
  };

  const castMagic = async () => {
    bgm.unlock(); // iOSで音を出すため、タップ直後に呼ぶ
    setBusy(true);
    try {
      // 「まほうを かけてるよ」の表示を先に描画させてから、重い画像処理をする
      await new Promise((resolve) => setTimeout(resolve, 50));
      const { canvas } = processDrawing(source, { crop, brightness, cutout, maxSize: OUTPUT_SIZE });
      await onDance({
        id: workId,
        title: title.trim() || defaultTitle,
        imageDataUrl: canvas.toDataURL("image/png"),
        originalDataUrl: cropToCanvas(source, crop, 1024).toDataURL("image/jpeg", 0.85),
        preset: "hop",
        createdAt: new Date().toISOString(),
        personality,
      });
    } catch (error) {
      console.warn("[edit] 絵を作れませんでした。", error);
      onMessage("うまく つくれなかったよ。もういちど おしてね。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-svh max-w-lg flex-col gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={step === "photo" ? onBack : () => goToStep("photo")}
          disabled={busy}
          className="grid size-12 place-items-center"
          aria-label={step === "photo" ? "ホームに もどる" : "しゃしんに もどる"}
        >
          <BackIcon className="size-8" />
        </button>
        <h1 className="font-display text-2xl">
          {step === "photo" ? "しゃしんを とる" : "えを ととのえる"}
        </h1>
        <span className="size-12" aria-hidden="true" />
      </header>

      <ol className="grid grid-cols-2 gap-1 rounded-2xl bg-night p-1">
        {(
          [
            ["photo", "1. しゃしん"],
            ["adjust", "2. ととのえる"],
          ] as const
        ).map(([value, label]) => (
          <li
            key={value}
            aria-current={step === value ? "step" : undefined}
            className="grid min-h-10 place-items-center rounded-xl font-display text-lg text-snow aria-[current=step]:bg-paper aria-[current=step]:text-ink"
          >
            {label}
          </li>
        ))}
      </ol>

      {step === "photo" ? (
        <>
          <div className="flex flex-1 items-center justify-center p-3">
            <CropFrame source={source} crop={crop} brightness={brightness} onChange={setCrop} />
          </div>
          <p className="text-center text-snow">かみの なかだけを かこってね。</p>
          <div className="grid grid-cols-2 gap-3">
            <PictureButton
              camera
              locked={locked}
              onLocked={onLocked}
              onPick={onRetake}
              className="cut-button cut-paper min-h-12 rounded-xl px-3 text-lg"
            >
              <CameraIcon />
              とりなおす
            </PictureButton>
            <button type="button" onClick={rotate} className="cut-button cut-paper min-h-12 rounded-xl px-3 text-lg">
              <RotateIcon />
              まわす
            </button>
          </div>
          <button
            type="button"
            onClick={() => goToStep("adjust")}
            className="cut-button cut-felt mt-auto min-h-18 w-full rounded-3xl px-6 text-3xl"
          >
            つぎへ
          </button>
        </>
      ) : (
        <>
          <CutoutPreview source={source} crop={crop} brightness={brightness} cutout={cutout} />
          <div className="flex flex-col gap-1">
            <Slider
              label="はいけいを けす"
              low="かみごと"
              high="たくさん"
              min={0}
              max={100}
              step={5}
              value={cutout}
              onChange={setCutout}
            />
            <Slider
              label="あかるさ"
              low="くらい"
              high="あかるい"
              min={0.7}
              max={1.4}
              step={0.05}
              value={brightness}
              onChange={setBrightness}
            />
            <label className="mt-1 flex items-center gap-3 font-display text-lg">
              なまえ
              <input
                type="text"
                value={title}
                maxLength={MAX_NAME_LENGTH}
                placeholder="おはなしで よぶ なまえ"
                onChange={(event) => setTitle(event.target.value)}
                className="min-h-12 min-w-0 flex-1 rounded-xl bg-paper px-4 font-body text-base text-ink placeholder:text-ink-soft"
              />
            </label>
            <fieldset className="mt-2">
              <legend className="mb-1 font-display text-lg">せいかく</legend>
              <div className="grid grid-cols-4 gap-1.5">
                {PERSONALITIES.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={personality === id}
                    onClick={() => setPersonality(id)}
                    className="min-h-12 rounded-xl bg-pine-light font-display text-[clamp(0.75rem,3.4vw,1rem)] text-paper aria-pressed:bg-gold aria-pressed:text-ink"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <button
            type="button"
            onClick={castMagic}
            disabled={busy}
            className="cut-button cut-felt mt-auto min-h-18 w-full rounded-3xl px-4 text-[clamp(1.375rem,7vw,1.875rem)]"
          >
            {busy ? "まほうを かけてるよ…" : "まほうを かけるよ！"}
          </button>
        </>
      )}
    </main>
  );
}

interface CutoutPreviewProps {
  source: HTMLCanvasElement;
  crop: CropRect;
  brightness: number;
  cutout: number;
}

function CutoutPreview({ source, crop, brightness, cutout }: CutoutPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    // スライダーを動かしている間は、最後の値だけを処理する
    const timer = setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const result = processDrawing(source, { crop, brightness, cutout, maxSize: PREVIEW_SIZE });
      canvas.width = result.canvas.width;
      canvas.height = result.canvas.height;
      getContext(canvas).drawImage(result.canvas, 0, 0);
      setNotFound(cutout > 0 && result.mode === "paper");
    }, 40);
    return () => clearTimeout(timer);
  }, [source, crop, brightness, cutout]);

  return (
    <div className="relative min-h-32 flex-1 overflow-hidden rounded-2xl bg-pine-light">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="きりぬいた えの プレビュー"
        className="absolute inset-0 h-full w-full object-contain p-4 drop-shadow-[0_8px_10px_rgb(4_20_24/0.5)]"
      />
      {notFound && (
        <p className="absolute inset-x-3 bottom-3 rounded-xl bg-night px-3 py-2 text-center text-sm">
          せんが みつからないので、かみごと とびだすよ。
        </p>
      )}
    </div>
  );
}

interface SliderProps {
  label: string;
  low: string;
  high: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}

function Slider({ label, low, high, min, max, step, value, onChange }: SliderProps) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-sm text-snow">
        <span>{low}</span>
        <span className="font-display text-lg text-paper">{label}</span>
        <span>{high}</span>
      </span>
      <input
        type="range"
        aria-label={label}
        className="slider block"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}
