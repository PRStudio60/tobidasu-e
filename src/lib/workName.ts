export const MAX_NAME_LENGTH = 20;

const AUTOMATIC_TITLE = /^さくひん \d+$/;

/** 名前を付けずに作った作品には、この題名が付く。 */
export function automaticTitle(number: number): string {
  return `さくひん ${number}`;
}

/** 自分で決めた名前か。自動の題名のままなら false。 */
export function hasOwnName(title: string): boolean {
  return title.trim() !== "" && !AUTOMATIC_TITLE.test(title.trim());
}
