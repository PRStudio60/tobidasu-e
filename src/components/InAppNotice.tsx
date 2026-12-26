"use client";

import { useEffect, useState } from "react";
import { isAppleMobile, isInAppBrowser } from "@/lib/client/device";

/** ほかのアプリの中で開いた人に、いつものブラウザで開き直してもらう案内。ふつうのブラウザでは何も出さない。 */
export function InAppNotice() {
  const [browser, setBrowser] = useState<"Safari" | "Chrome" | null>(null);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (isInAppBrowser()) setBrowser(isAppleMobile() ? "Safari" : "Chrome");
  }, []);

  if (!browser) return null;

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  };

  return (
    <aside className="flex w-full flex-col gap-2 rounded-2xl bg-paper px-4 py-3 text-ink">
      <p className="break-keep font-display text-lg">{browser}で ひらいてね</p>
      <p className="text-sm text-ink-soft">
        おうちの方へ：アプリの中の画面では、カメラや保存が使えないことがあります。メニューからブラウザで開くか、URLをコピーして{browser}に貼り付けてください。
      </p>
      <button type="button" onClick={copyUrl} className="cut-button cut-gold min-h-12 rounded-xl px-4 text-base">
        {copy === "copied" ? "コピーしました！" : "URLを コピー"}
      </button>
      {copy === "failed" && (
        <p role="alert" className="select-all break-all text-sm">
          {window.location.origin}
        </p>
      )}
    </aside>
  );
}
