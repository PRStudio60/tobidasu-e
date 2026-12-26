"use client";

import type { ChangeEvent, MouseEvent, ReactNode } from "react";

interface PictureButtonProps {
  className: string;
  children: ReactNode;
  /** true ならスマホの背面カメラを直接ひらく。 */
  camera?: boolean;
  /** 無料分を使い切っているとき true。写真を選ぶ前に案内を出す。 */
  locked: boolean;
  onLocked: () => void;
  onPick: (file: File) => void;
}

export function PictureButton({ className, children, camera, locked, onLocked, onPick }: PictureButtonProps) {
  const handleClick = (event: MouseEvent<HTMLInputElement>) => {
    if (!locked) return;
    event.preventDefault();
    onLocked();
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // 同じ写真をもう一度選べるようにする
    if (file) onPick(file);
  };

  return (
    <label className={className}>
      <input
        type="file"
        accept="image/*"
        capture={camera ? "environment" : undefined}
        className="sr-only"
        onClick={handleClick}
        onChange={handleChange}
      />
      {children}
    </label>
  );
}
