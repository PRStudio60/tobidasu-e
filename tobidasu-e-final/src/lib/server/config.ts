/** 本番では、明示的に許可したときだけテスト用リセットを使える。 */
export function testToolsEnabled(): boolean {
  const setting = process.env.ENABLE_TEST_TOOLS;
  if (setting) return setting === "true";
  return process.env.NODE_ENV !== "production";
}
