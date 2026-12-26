"use client";

import { useEffect, useMemo, useState } from "react";
import type { CompanionPicture } from "@/lib/dance/companions";
import { loadImage } from "@/lib/image/loadImage";
import type { PopArtItem } from "@/lib/types";

/**
 * 保存済みの作品(新しい順)から、主役と一緒に出る絵を limit 枚まで選んで読み込む。
 * 主役 hero と同じ絵や、まったく同じ絵の2枚目は選ばない。
 * works から消えた作品は、その描画からすぐ結果にも出なくなる。開けない絵は飛ばす。
 */
export function useCompanions(works: PopArtItem[], limit: number, hero?: PopArtItem): CompanionPicture[] {
  const [images, setImages] = useState<ReadonlyMap<string, HTMLImageElement>>(new Map());
  const heroId = hero?.id;
  const heroImage = hero?.imageDataUrl;

  const chosen = useMemo(() => {
    const seen = new Set([heroImage]);
    const candidates = works.filter((work) => {
      if (work.id === heroId || seen.has(work.imageDataUrl)) return false;
      seen.add(work.imageDataUrl);
      return true;
    });
    return candidates.slice(0, limit);
  }, [works, limit, heroId, heroImage]);

  useEffect(() => {
    let active = true;
    for (const { id, imageDataUrl } of chosen) {
      loadImage(imageDataUrl)
        .then((image) => {
          if (active) setImages((current) => (current.has(id) ? current : new Map(current).set(id, image)));
        })
        .catch((error: unknown) => console.warn("[works] おともの絵を開けません。", error));
    }
    return () => {
      active = false;
    };
  }, [chosen]);

  return useMemo(
    () =>
      chosen.flatMap(({ id, title, preset }) => {
        const source = images.get(id);
        return source ? [{ id, title, preset, source, width: source.naturalWidth, height: source.naturalHeight }] : [];
      }),
    [chosen, images],
  );
}
