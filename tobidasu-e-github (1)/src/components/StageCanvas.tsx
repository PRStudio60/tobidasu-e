"use client";

import { useEffect, useRef, type PointerEvent, type RefObject } from "react";
import type { CompanionPicture } from "@/lib/dance/companions";
import { DanceEngine, type MusicClock, type StageLayout } from "@/lib/dance/engine";
import type { DancePresetId } from "@/lib/types";

export interface StagePicture {
  source: CanvasImageSource;
  width: number;
  height: number;
}

interface StageCanvasProps {
  picture: StagePicture | null;
  /** 主役の左右で一緒に踊る作品。 */
  companions?: CompanionPicture[];
  preset: DancePresetId;
  /** 描画中に変えない定数を渡すこと(変わるとエンジンを作り直す)。 */
  layout: StageLayout;
  music?: MusicClock;
  /** 端末の傾きセンサーを使う。 */
  useSensor?: boolean;
  className?: string;
  label: string;
  /** おさんぽなど、外から描画エンジンを動かしたいときに渡す。 */
  engineRef?: RefObject<DanceEngine | null>;
}

const SENSOR_RANGE_DEGREES = 24;
const NO_COMPANIONS: CompanionPicture[] = [];

export function StageCanvas({
  picture,
  companions = NO_COMPANIONS,
  preset,
  layout,
  music,
  useSensor = false,
  className = "",
  label,
  engineRef: externalEngineRef,
}: StageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ownEngineRef = useRef<DanceEngine | null>(null);
  const engineRef = externalEngineRef ?? ownEngineRef;
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const drag = useRef({ x: 0, y: 0 });
  const sensor = useRef({ x: 0, y: 0 });

  const applyTilt = () => {
    engineRef.current?.setTilt(drag.current.x + sensor.current.x, drag.current.y + sensor.current.y);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new DanceEngine(canvas, {
      layout,
      music,
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    engineRef.current = engine;

    const resizeObserver = new ResizeObserver(() => engine.resize(canvas.clientWidth, canvas.clientHeight));
    resizeObserver.observe(canvas);
    // 画面の外にあるときは描画を止めて電池を節約する
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) engine.start();
      else engine.stop();
    });
    visibilityObserver.observe(canvas);

    return () => {
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      engine.stop();
      engineRef.current = null;
    };
  }, [layout, music, engineRef]);

  useEffect(() => {
    if (picture) engineRef.current?.setPicture(picture.source, picture.width, picture.height);
  }, [picture, layout, music, engineRef]);

  useEffect(() => {
    engineRef.current?.setCompanions(companions);
  }, [companions, layout, music, engineRef]);

  useEffect(() => {
    engineRef.current?.setPreset(preset);
  }, [preset, layout, music, engineRef]);

  useEffect(() => {
    if (!useSensor) return;
    let baseline: { gamma: number; beta: number } | null = null;
    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (event.gamma === null || event.beta === null) return;
      baseline ??= { gamma: event.gamma, beta: event.beta };
      // 持ち方が変わっても正面に戻るよう、基準をゆっくり追従させる
      baseline.gamma += (event.gamma - baseline.gamma) * 0.004;
      baseline.beta += (event.beta - baseline.beta) * 0.004;
      sensor.current = {
        x: Math.max(-1, Math.min(1, (event.gamma - baseline.gamma) / SENSOR_RANGE_DEGREES)),
        y: Math.max(-1, Math.min(1, (event.beta - baseline.beta) / SENSOR_RANGE_DEGREES)),
      };
      applyTilt();
    };
    window.addEventListener("deviceorientation", handleOrientation);
    return () => {
      window.removeEventListener("deviceorientation", handleOrientation);
      sensor.current = { x: 0, y: 0 };
    };
  }, [useSensor]);

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    dragStart.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!dragStart.current) return;
    const range = Math.min(event.currentTarget.clientWidth, 480) * 0.4;
    drag.current = {
      x: (event.clientX - dragStart.current.x) / range,
      y: (event.clientY - dragStart.current.y) / range,
    };
    applyTilt();
  };

  const handlePointerEnd = () => {
    dragStart.current = null;
    drag.current = { x: 0, y: 0 };
    applyTilt();
  };

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      className={`block h-full w-full select-none ${className}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    />
  );
}
