/** 壊れたJSONやオブジェクト以外は空オブジェクトとして扱う。値の検証は呼び出し側で行う。 */
export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
