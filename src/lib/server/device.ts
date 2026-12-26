import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";

const COOKIE_NAME = "tobidasu_device";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * ログインなしで端末を見分けるための匿名ID。
 * 将来ユーザー登録を入れるときは、この関数がユーザーIDを返すようにする。
 */
export async function getDeviceId(): Promise<string> {
  const jar = await cookies();
  const current = jar.get(COOKIE_NAME)?.value;
  if (current && UUID_PATTERN.test(current)) return current;

  const deviceId = randomUUID();
  jar.set(COOKIE_NAME, deviceId, {
    httpOnly: true,
    sameSite: "lax",
    secure: (await headers()).get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return deviceId;
}
