/**
 * crypto.randomUUID は https / localhost でしか使えない。
 * スマホ実機から http://192.168.x.x で開いても動くよう getRandomValues で作る。
 */
export function createId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
