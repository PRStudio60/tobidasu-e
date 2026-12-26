"use client";

import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { getContext } from "@/lib/image/loadImage";
import { clamp } from "@/lib/image/pixelMath";
import type { CropRect } from "@/lib/image/processDrawing";

type Handle = "move" | "top-left" | "top-right" | "bottom-left" | "bottom-right";

const CORNERS: readonly { handle: Handle; className: string; label: string }[] = [
  { handle: "top-left", className: "left-0 top-0", label: "ひだりうえの かど" },
  { handle: "top-right", className: "left-full top-0", label: "みぎうえの かど" },
  { handle: "bottom-left", className: "left-0 top-full", label: "ひだりしたの かど" },
  { handle: "bottom-right", className: "left-full top-full", label: "みぎしたの かど" },
];

const MIN_SIZE = 0.15;
const KEY_STEP = 0.02;

function dragCrop(start: CropRect, handle: Handle, dx: number, dy: number): CropRect {
  if (handle === "move") {
    return {
      ...start,
      x: clamp(start.x + dx, 0, 1 - start.width),
      y: clamp(start.y + dy, 0, 1 - start.height),
    };
  }
  let left = start.x;
  let top = start.y;
  let right = start.x + start.width;
  let bottom = start.y + start.height;
  if (handle.endsWith("left")) left = clamp(left + dx, 0, right - MIN_SIZE);
  else right = clamp(right + dx, left + MIN_SIZE, 1);
  if (handle.startsWith("top")) top = clamp(top + dy, 0, bottom - MIN_SIZE);
  else bottom = clamp(bottom + dy, top + MIN_SIZE, 1);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

interface CropFrameProps {
  source: HTMLCanvasElement;
  crop: CropRect;
  brightness: number;
  onChange: (crop: CropRect) => void;
}

export function CropFrame({ source, crop, brightness, onChange }: CropFrameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ handle: Handle; x: number; y: number; crop: CropRect } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = source.width;
    canvas.height = source.height;
    getContext(canvas).drawImage(source, 0, 0);
  }, [source]);

  const startDrag = (handle: Handle) => (event: PointerEvent<HTMLElement>) => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { handle, x: event.clientX, y: event.clientY, crop };
  };

  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    const start = dragRef.current;
    const frame = frameRef.current;
    if (!start || !frame) return;
    const dx = (event.clientX - start.x) / frame.clientWidth;
    const dy = (event.clientY - start.y) / frame.clientHeight;
    onChange(dragCrop(start.crop, start.handle, dx, dy));
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const handleKey = (handle: Handle) => (event: KeyboardEvent<HTMLElement>) => {
    const moves: Record<string, readonly [number, number]> = {
      ArrowLeft: [-KEY_STEP, 0],
      ArrowRight: [KEY_STEP, 0],
      ArrowUp: [0, -KEY_STEP],
      ArrowDown: [0, KEY_STEP],
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    onChange(dragCrop(crop, handle, move[0], move[1]));
  };

  return (
    <div ref={frameRef} className="relative overflow-visible">
      <canvas
        ref={canvasRef}
        className="block max-h-[calc(100svh-23rem)] min-h-40 max-w-full rounded-md"
        style={{ filter: `brightness(${brightness})` }}
      />
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-md">
        <div
          className="absolute shadow-[0_0_0_2000px_rgb(8_30_36/0.62)]"
          style={{
            left: `${crop.x * 100}%`,
            top: `${crop.y * 100}%`,
            width: `${crop.width * 100}%`,
            height: `${crop.height * 100}%`,
          }}
        />
      </div>
      <div
        className="absolute touch-none cursor-move border-3 border-gold"
        style={{
          left: `${crop.x * 100}%`,
          top: `${crop.y * 100}%`,
          width: `${crop.width * 100}%`,
          height: `${crop.height * 100}%`,
        }}
        onPointerDown={startDrag("move")}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {CORNERS.map(({ handle, className, label }) => (
          <button
            key={handle}
            type="button"
            aria-label={`${label}を うごかす(やじるしキー)`}
            className={`absolute grid size-12 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-full ${className}`}
            onPointerDown={startDrag(handle)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={handleKey(handle)}
          >
            <span className="size-7 rounded-full border-4 border-paper bg-felt shadow-md" />
          </button>
        ))}
      </div>
    </div>
  );
}
