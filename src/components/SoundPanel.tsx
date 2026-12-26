import { useEffect, useRef, useState } from "react";
import { bgm, DEFAULT_BGM_VOLUME } from "@/lib/audio/bgm";
import { readBgmSettings, saveBgmSettings, type BgmSettings } from "@/lib/audio/bgmSettings";
import { SoundOffIcon, SoundOnIcon } from "./icons";

/** 音楽のボタン。押すと、オン・オフと音量のパネルが開く。 */
export function SoundPanel({ buttonClassName }: { buttonClassName: string }) {
  const [settings, setSettings] = useState(readBgmSettings);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const { muted, volume } = settings;
  const silent = muted || volume === 0;

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const change = (next: BgmSettings) => {
    setSettings(next);
    bgm.setVolume(next.volume);
    bgm.setMuted(next.muted);
    saveBgmSettings(next);
  };
  const toggleMuted = () => {
    // 音量0のままオンにしても聞こえないので、いつもの音量に戻す
    if (silent) change({ muted: false, volume: volume || DEFAULT_BGM_VOLUME });
    else change({ muted: true, volume });
  };

  const Icon = silent ? SoundOffIcon : SoundOnIcon;
  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={buttonClassName}
        aria-label={silent ? "おんがく（いまは おやすみ）" : "おんがく"}
      >
        <Icon className="size-7" />
      </button>
      {open && (
        <div
          role="group"
          aria-label="おんがくの せってい"
          className="absolute top-full right-0 z-10 mt-4 flex w-72 items-center gap-4 rounded-3xl bg-paper p-4 text-ink shadow-[0_6px_16px_rgb(4_20_24/0.35)]"
        >
          <button
            type="button"
            onClick={toggleMuted}
            aria-pressed={!silent}
            aria-label="おんがくを ならす"
            className={`cut-button size-13 shrink-0 rounded-full ${silent ? "bg-paper-dark [--edge:#c9b88f]" : "cut-gold"}`}
          >
            <Icon className="size-7" />
          </button>
          <label className="min-w-0 flex-1 font-display">
            おとの おおきさ
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(event) => change({ muted: false, volume: Number(event.target.value) })}
              className="slider"
            />
          </label>
        </div>
      )}
    </div>
  );
}
