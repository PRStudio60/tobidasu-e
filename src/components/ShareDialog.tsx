"use client";

import { useEffect, useRef, useState } from "react";
import { recordStep } from "@/lib/client/analytics";
import { isAppleMobile } from "@/lib/client/device";
import { ClipCancelled, type Clip } from "@/lib/share/recordClip";
import { CameraIcon, CloseIcon, DownloadIcon, ShareIcon } from "./icons";
import { PictureButton } from "./PictureButton";

const HASHTAG = "#ぼくのとびだす絵";

type State =
  | { phase: "ready"; message?: string }
  | { phase: "making"; progress: number }
  | { phase: "done"; clip: Clip; file: File; url: string; message?: string };

interface ShareDialogProps {
  /** 紙に描いた絵の写真が残っているか。 */
  hasPhoto: boolean;
  /** 無料分を使い切っているか。 */
  locked: boolean;
  onLocked: () => void;
  onRetake: (file: File) => void;
  onMake: (withPhoto: boolean, onProgress: (ratio: number) => void, signal: AbortSignal) => Promise<Clip>;
  onClose: () => void;
}

/** 保存したものが、どこに入るか。 */
function whereSaved(kind: Clip["kind"], canShare: boolean): string {
  const word = kind === "video" ? "動画" : "画像";
  if (isAppleMobile()) {
    return canShare
      ? `写真アプリに入れるには、「シェアする」から「${kind === "video" ? "ビデオ" : "画像"}を保存」を選びます。「ほぞんする」では「ファイル」アプリに入ります。`
      : `保存した${word}は、「ファイル」アプリの「ダウンロード」に入ります。`;
  }
  return `保存した${word}は、「ダウンロード」フォルダに入ります。`;
}

export function ShareDialog({ hasPhoto, locked, onLocked, onRetake, onMake, onClose }: ShareDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const making = useRef<AbortController | null>(null);
  const [withPhoto, setWithPhoto] = useState(true);
  const [state, setState] = useState<State>({ phase: "ready" });
  const url = state.phase === "done" ? state.url : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      making.current?.abort();
      dialog?.close();
    };
  }, []);

  useEffect(() => {
    if (!url) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);

  const make = async () => {
    const controller = new AbortController();
    making.current = controller;
    setState({ phase: "making", progress: 0 });
    try {
      const clip = await onMake(
        hasPhoto && withPhoto,
        (progress) => setState({ phase: "making", progress }),
        controller.signal,
      );
      if (controller.signal.aborted) return;
      const name = clip.kind === "video" ? "tobidasu-e.mp4" : "tobidasu-e.jpg";
      const file = new File([clip.blob], name, { type: clip.blob.type });
      setState({ phase: "done", clip, file, url: URL.createObjectURL(clip.blob) });
      recordStep("share-made");
    } catch (error) {
      if (controller.signal.aborted) return;
      if (!(error instanceof ClipCancelled)) console.warn("[share] 作れませんでした。", error);
      setState({
        phase: "ready",
        message:
          error instanceof ClipCancelled
            ? "とちゅうで とまっちゃった。この がめんのまま まってね。"
            : "うまく つくれなかったよ。もういちど おしてね。",
      });
    }
  };

  const postText = () => `かいた絵が とびだして おどったよ！ ${HASHTAG}`;

  const share = async () => {
    if (state.phase !== "done") return;
    try {
      await navigator.share({ files: [state.file], text: `${postText()} ${window.location.origin}` });
      recordStep("share-sent");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return; // 自分でやめたとき
      setState({ ...state, message: "シェアできなかったよ。「ほぞん」してから つかってね。" });
    }
  };

  const canShare = state.phase === "done" && (navigator.canShare?.({ files: [state.file] }) ?? false);
  const word = state.phase === "done" && state.clip.kind === "image" ? "がぞう" : "どうが";

  const again = (
    <PictureButton
      camera
      locked={locked}
      onLocked={onLocked}
      onPick={onRetake}
      className="cut-button cut-gold min-h-14 flex-1 break-keep rounded-2xl px-2 text-lg"
    >
      <CameraIcon />
      もう1まい つくる
    </PictureButton>
  );

  return (
    <dialog
      ref={dialogRef}
      className="plan-dialog"
      aria-labelledby="share-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="flex flex-col gap-4 p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="flex items-center gap-3">
          <h2 id="share-heading" className="flex-1 break-keep font-display text-2xl leading-snug">
            {state.phase === "done" ? `${word}が できたよ！` : "どうがに して みせよう！"}
          </h2>
          <button type="button" onClick={onClose} className="-mr-2 grid size-12 place-items-center" aria-label="とじる">
            <CloseIcon />
          </button>
        </header>

        {state.phase === "ready" && (
          <>
            <p className="break-keep text-ink-soft">えが とびだして おどる ところを、みじかい どうがに するよ。</p>
            {hasPhoto && (
              <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 border-paper-dark px-4 py-2">
                <input
                  type="checkbox"
                  checked={withPhoto}
                  onChange={(event) => setWithPhoto(event.target.checked)}
                  className="size-6 shrink-0 accent-felt"
                />
                <span className="break-keep">さいしょに、かみに かいた えの しゃしんを みせる</span>
              </label>
            )}
            {state.message && (
              <p role="alert" className="break-keep text-felt-dark">
                {state.message}
              </p>
            )}
            <button type="button" onClick={make} className="cut-button cut-felt min-h-16 rounded-2xl px-4 text-2xl">
              つくる！
            </button>
          </>
        )}

        {state.phase === "making" && (
          <div className="flex flex-col gap-3 py-4">
            <p role="status" className="break-keep text-center font-display text-xl">
              とっているよ… このまま まってね
            </p>
            <div className="h-4 overflow-hidden rounded-full bg-paper-dark">
              <div className="h-full rounded-full bg-felt" style={{ width: `${Math.round(state.progress * 100)}%` }} />
            </div>
          </div>
        )}

        {state.phase === "done" && (
          <>
            {state.clip.kind === "video" ? (
              <video
                src={state.url}
                autoPlay
                loop
                muted
                playsInline
                controls
                className="mx-auto h-[34svh] rounded-2xl bg-night"
                aria-label="できた どうが"
              />
            ) : (
              <img src={state.url} alt="できた がぞう" className="mx-auto h-[34svh] rounded-2xl" />
            )}
            {state.message && (
              <p role="alert" className="break-keep text-felt-dark">
                {state.message}
              </p>
            )}
            {canShare && (
              <button type="button" onClick={share} className="cut-button cut-felt min-h-16 rounded-2xl px-4 text-2xl">
                <ShareIcon className="size-7" />
                シェアする
              </button>
            )}
            <div className="flex gap-3">
              <a
                href={state.url}
                download={state.file.name}
                onClick={() => recordStep("share-sent")}
                className={`cut-button min-h-14 flex-1 rounded-2xl px-2 text-lg ${canShare ? "cut-paper" : "cut-felt"}`}
              >
                <DownloadIcon />
                ほぞんする
              </a>
              {canShare && again}
              {!canShare && (
                <a
                  href={`https://x.com/intent/post?text=${encodeURIComponent(postText())}&url=${encodeURIComponent(window.location.origin)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => recordStep("share-sent")}
                  className="cut-button cut-paper min-h-14 flex-1 rounded-2xl px-2 text-lg"
                >
                  Xを ひらく
                </a>
              )}
            </div>
            {!canShare && again}
            <p className="text-sm text-ink-soft">
              おうちの方へ：{whereSaved(state.clip.kind, canShare)}公開する前に、名前や住所、顔などが写っていないかを確かめてください。
              {!canShare && `Xには、保存した${state.clip.kind === "video" ? "動画" : "画像"}を選んで付けてください。`}
            </p>
          </>
        )}
      </div>
    </dialog>
  );
}
