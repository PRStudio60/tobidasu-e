import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { canCreateDance, createEntitlement } from "@/lib/billing/entitlement";
import type { PlanId } from "@/lib/billing/plans";
import type { UsageEntitlement } from "@/lib/types";

export interface ConsumeResult {
  allowed: boolean;
  entitlement: UsageEntitlement;
}

/**
 * 利用回数の永続化インターフェース。Supabase / KV へ移すときはこれを実装する。
 * consume は「判定と加算」を不可分に行うこと(SQLなら1トランザクション、KVならLua等)。
 */
export interface UsageStore {
  get(deviceId: string): Promise<UsageEntitlement>;
  /** 同じ workId の再送では二重に消費しない。 */
  consume(deviceId: string, workId: string): Promise<ConsumeResult>;
  /** お話のAI生成を1回分確保する。この端末で作った作品でなければ、または上限に達していれば false。 */
  claimStory(deviceId: string, workId: string): Promise<boolean>;
  recordInterest(deviceId: string, planId: PlanId): Promise<void>;
  /** テスト用。 */
  reset(deviceId: string, planTier: UsageEntitlement["planTier"]): Promise<UsageEntitlement>;
}

interface UsageRecord {
  usedCount: number;
  planTier: UsageEntitlement["planTier"];
  recentWorkIds: string[];
  /** 作品ごとの、お話をAIで作った回数。 */
  storyAttempts?: Record<string, number>;
  interests: PlanId[];
}

type UsageTable = Record<string, UsageRecord>;

const RECENT_WORK_LIMIT = 20;
const STORY_ATTEMPT_LIMIT = 3;

function emptyRecord(): UsageRecord {
  return { usedCount: 0, planTier: "free", recentWorkIds: [], interests: [] };
}

function toEntitlement(record: UsageRecord): UsageEntitlement {
  return createEntitlement(record.usedCount, record.planTier);
}

export class MemoryUsageStore implements UsageStore {
  protected table: UsageTable = {};
  private queue: Promise<unknown> = Promise.resolve();

  protected async load(): Promise<void> {}
  protected async save(): Promise<void> {}

  /** 処理を1件ずつ順番に実行し、同時リクエストでの二重消費を防ぐ。 */
  private exclusive<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.catch(() => undefined);
    return result;
  }

  get(deviceId: string): Promise<UsageEntitlement> {
    return this.exclusive(async () => {
      await this.load();
      return toEntitlement(this.table[deviceId] ?? emptyRecord());
    });
  }

  consume(deviceId: string, workId: string): Promise<ConsumeResult> {
    return this.exclusive(async () => {
      await this.load();
      const record = this.table[deviceId] ?? emptyRecord();
      if (record.recentWorkIds.includes(workId)) {
        return { allowed: true, entitlement: toEntitlement(record) };
      }
      if (!canCreateDance(toEntitlement(record))) {
        return { allowed: false, entitlement: toEntitlement(record) };
      }
      record.usedCount += 1;
      record.recentWorkIds = [...record.recentWorkIds, workId].slice(-RECENT_WORK_LIMIT);
      this.table[deviceId] = record;
      await this.save();
      return { allowed: true, entitlement: toEntitlement(record) };
    });
  }

  claimStory(deviceId: string, workId: string): Promise<boolean> {
    return this.exclusive(async () => {
      await this.load();
      const record = this.table[deviceId];
      if (!record?.recentWorkIds.includes(workId)) return false;
      const attempts = record.storyAttempts?.[workId] ?? 0;
      if (attempts >= STORY_ATTEMPT_LIMIT) return false;
      record.storyAttempts = { ...record.storyAttempts, [workId]: attempts + 1 };
      await this.save();
      return true;
    });
  }

  recordInterest(deviceId: string, planId: PlanId): Promise<void> {
    return this.exclusive(async () => {
      await this.load();
      const record = this.table[deviceId] ?? emptyRecord();
      if (!record.interests.includes(planId)) record.interests.push(planId);
      this.table[deviceId] = record;
      await this.save();
    });
  }

  reset(deviceId: string, planTier: UsageEntitlement["planTier"]): Promise<UsageEntitlement> {
    return this.exclusive(async () => {
      await this.load();
      const record = { ...(this.table[deviceId] ?? emptyRecord()), usedCount: 0, recentWorkIds: [], planTier };
      this.table[deviceId] = record;
      await this.save();
      return toEntitlement(record);
    });
  }
}

/** 1台のNodeサーバー向け。書き込めない環境ではメモリ保存に切り替わる。 */
export class FileUsageStore extends MemoryUsageStore {
  private loaded = false;
  private writable = true;

  constructor(private readonly filePath: string) {
    super();
  }

  protected override async load(): Promise<void> {
    if (this.loaded) return;
    try {
      this.table = JSON.parse(await readFile(this.filePath, "utf8")) as UsageTable;
    } catch (error) {
      // 初回起動でファイルが無いのは正常。それ以外(破損など)は黙って上書きしない。
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    this.loaded = true;
  }

  protected override async save(): Promise<void> {
    if (!this.writable) return;
    const temporaryPath = `${this.filePath}.tmp`;
    try {
      await mkdir(path.dirname(this.filePath), { recursive: true });
      await writeFile(temporaryPath, JSON.stringify(this.table, null, 2));
      await rename(temporaryPath, this.filePath);
    } catch (error) {
      this.writable = false;
      console.warn("[usage] ファイルに保存できないため、メモリ保存に切り替えます。", error);
    }
  }
}

function createUsageStore(): UsageStore {
  if (process.env.USAGE_STORE === "memory") return new MemoryUsageStore();
  const directory = process.env.DATA_DIR || ".data";
  return new FileUsageStore(path.join(/* turbopackIgnore: true */ process.cwd(), directory, "usage.json"));
}

// ルートごとにモジュールが別々に読み込まれても、ストアは1つだけにする。
const shared = globalThis as typeof globalThis & { __usageStore?: UsageStore };

export function getUsageStore(): UsageStore {
  shared.__usageStore ??= createUsageStore();
  return shared.__usageStore;
}
