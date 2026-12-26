"use client";

import { useEffect, useRef } from "react";
import { STORY_CHOICES, type WalkStoryId } from "@/lib/walk/walkStories";
import { CloseIcon, DiceIcon } from "./icons";

interface StoryPickerProps {
  heroTitle: string;
  onRandom: () => void;
  onPick: (id: WalkStoryId) => void;
  onClose: () => void;
}

export function StoryPicker({ heroTitle, onRandom, onPick, onClose }: StoryPickerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="plan-dialog"
      aria-labelledby="story-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex flex-col gap-4 p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="flex items-center gap-3">
          <h2 id="story-heading" className="flex-1 break-keep font-display text-2xl leading-snug">
            どの おはなしに する？
          </h2>
          <button type="button" onClick={onClose} className="-mr-2 grid size-12 place-items-center" aria-label="とじる">
            <CloseIcon />
          </button>
        </header>
        <button type="button" onClick={onRandom} className="cut-button cut-gold min-h-16 rounded-2xl px-4 text-2xl">
          <DiceIcon className="size-8" />
          おまかせ
        </button>
        <div className="grid grid-cols-2 gap-3 pb-1">
          {STORY_CHOICES.map(({ id, emoji, title }) => (
            <button
              key={id}
              type="button"
              onClick={() => onPick(id)}
              className="cut-button min-h-24 flex-col gap-1! break-keep rounded-2xl bg-paper-dark px-2 py-2 text-base [--edge:#c9b88f] wrap-anywhere"
            >
              <span aria-hidden="true" className="text-3xl leading-none">
                {emoji}
              </span>
              {title(heroTitle)}
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}
