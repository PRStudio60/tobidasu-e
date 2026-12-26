/** iPhone・iPad。iPadのSafariは Mac を名乗るので、さわれる画面かどうかでも見分ける。 */
export function isAppleMobile(): boolean {
  const { userAgent, maxTouchPoints } = navigator;
  return /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes("Macintosh") && maxTouchPoints > 1);
}

/**
 * XやLINEなど、ほかのアプリの中の画面で開いているか。カメラや保存が使えないことがある。
 * アプリの名前が入らないこともあるので、アプリ内の画面に共通の特徴(Androidは「; wv」、iPhoneは「Safari」が無い)も見る。
 */
export function isInAppBrowser(): boolean {
  const { userAgent } = navigator;
  if (/Twitter|Instagram|FBAN|FBAV|Line\/|TikTok|musical_ly|; wv\)/i.test(userAgent)) return true;
  // ホーム画面から開いたときも「Safari」が無いので、除く
  const fromHomeScreen = "standalone" in navigator && navigator.standalone === true;
  return /iPhone|iPad|iPod/.test(userAgent) && !userAgent.includes("Safari/") && !fromHomeScreen;
}
