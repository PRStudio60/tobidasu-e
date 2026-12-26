"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { hasOwnName, MAX_NAME_LENGTH } from "@/lib/workName";
import { CloseIcon } from "./icons";

interface NameDialogProps {
  /** 今の題名。まだ名前がなければ、空の欄から始める。 */
  title: string;
  onSave: (name: string) => void;
  onClose: () => void;
}

export function NameDialog({ title, onSave, onClose }: NameDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(hasOwnName(title) ? title : "");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (hasOwnName(name)) onSave(name.trim());
  };

  return (
    <dialog
      ref={dialogRef}
      className="plan-dialog"
      aria-labelledby="name-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form onSubmit={save} className="flex flex-col gap-4 p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="flex items-center gap-3">
          <h2 id="name-heading" className="flex-1 break-keep font-display text-2xl leading-snug">
            なまえを おしえて！
          </h2>
          <button type="button" onClick={onClose} className="-mr-2 grid size-12 place-items-center" aria-label="とじる">
            <CloseIcon />
          </button>
        </header>
        <label className="flex flex-col gap-2 text-ink-soft">
          おはなしの なかで、この なまえで よぶよ。
          <input
            type="text"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            autoFocus
            autoComplete="off"
            enterKeyHint="done"
            aria-label="なまえ"
            placeholder="れい：にゃんた"
            onChange={(event) => setName(event.target.value)}
            className="min-h-16 w-full rounded-2xl border-2 border-ink/25 bg-white px-4 font-display text-2xl text-ink placeholder:text-ink-soft/60"
          />
        </label>
        <button
          type="submit"
          disabled={!hasOwnName(name)}
          className="cut-button cut-felt min-h-16 rounded-2xl px-4 text-2xl disabled:opacity-45"
        >
          これに する！
        </button>
      </form>
    </dialog>
  );
}
