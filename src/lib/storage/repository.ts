import { z } from "zod";
import { createId } from "@/lib/id";
import type { StorageAdapter, StoreName, StoredRecord } from "./adapter";
import { getStorage } from "./database";
import { StorageError, toStorageError } from "./errors";
import { emitStorageChange } from "./events";

export type DocumentKind = "resume" | "note" | "banner" | "snippet" | "dataset" | "workbook" | "document" | "invoice";

/** Fields every locally stored document shares. */
export const baseDocumentSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["resume", "note", "banner", "snippet", "dataset", "workbook", "document", "invoice"]),
  schemaVersion: z.number().int().positive(),
  title: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type BaseDocument = z.infer<typeof baseDocumentSchema>;

/** Upgrade function from version N to N+1, keyed by N. */
export type Migrations = Record<number, (doc: Record<string, unknown>) => Record<string, unknown>>;

export interface QuarantinedRecord {
  id: string;
  sourceStore: StoreName;
  originalId: string | null;
  reason: string;
  raw: unknown;
  quarantinedAt: number;
}

export interface RepositoryConfig<T extends BaseDocument> {
  store: StoreName;
  kind: DocumentKind;
  schema: z.ZodType<T>;
  currentVersion: number;
  migrations?: Migrations;
  /** Supplies a storage adapter; defaults to the shared app database. */
  getAdapter?: () => Promise<StorageAdapter>;
}

export type MigrationResult =
  | { ok: true; value: Record<string, unknown>; migrated: boolean }
  | { ok: false; reason: string };

/** Runs sequential migrations on a raw record. Never mutates the input. */
export function migrateRecord(raw: unknown, currentVersion: number, migrations: Migrations = {}): MigrationResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, reason: "Record is not an object." };
  let doc: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  let version = typeof doc.schemaVersion === "number" ? doc.schemaVersion : 1;
  if (version > currentVersion) {
    return { ok: false, reason: `Created by a newer version of Toolnest (schema v${version}). Update the app to open it.` };
  }
  let migrated = false;
  while (version < currentVersion) {
    const step = migrations[version];
    if (!step) return { ok: false, reason: `No migration available from schema v${version}.` };
    try {
      doc = step(doc);
    } catch (error) {
      return { ok: false, reason: `Migration from v${version} failed: ${error instanceof Error ? error.message : String(error)}` };
    }
    version += 1;
    doc.schemaVersion = version;
    migrated = true;
  }
  return { ok: true, value: doc, migrated };
}

export function formatZodError(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((i) => `${i.path.length ? i.path.join(".") : "(root)"}: ${i.message}`)
    .join("; ");
}

export interface ValidationOutcome<T> {
  ok: boolean;
  value?: T;
  reason?: string;
  migrated?: boolean;
}

/**
 * Typed CRUD repository for one kind of document.
 *
 * - Reads are validated; invalid records are moved to the quarantine store
 *   (never silently dropped) so their raw content can still be exported.
 * - Older schema versions are migrated on read and written back.
 * - All writes emit change events so lists stay in sync across views and tabs.
 */
export class DocumentRepository<T extends BaseDocument> {
  readonly store: StoreName;
  readonly kind: DocumentKind;
  private readonly config: RepositoryConfig<T>;

  constructor(config: RepositoryConfig<T>) {
    this.config = config;
    this.store = config.store;
    this.kind = config.kind;
  }

  private adapter(): Promise<StorageAdapter> {
    return (this.config.getAdapter ?? getStorage)();
  }

  /** Validates (and migrates) an arbitrary value as a document of this kind. */
  validate(raw: unknown): ValidationOutcome<T> {
    const migration = migrateRecord(raw, this.config.currentVersion, this.config.migrations);
    if (!migration.ok) return { ok: false, reason: migration.reason };
    if (migration.value.kind !== undefined && migration.value.kind !== this.kind) {
      return { ok: false, reason: `Expected a ${this.kind} document but found "${String(migration.value.kind)}".` };
    }
    const parsed = this.config.schema.safeParse({ kind: this.kind, ...migration.value });
    if (!parsed.success) return { ok: false, reason: formatZodError(parsed.error) };
    return { ok: true, value: parsed.data, migrated: migration.migrated };
  }

  private async quarantine(adapter: StorageAdapter, raw: unknown, reason: string) {
    const originalId = raw && typeof raw === "object" && typeof (raw as { id?: unknown }).id === "string" ? (raw as { id: string }).id : null;
    const record: QuarantinedRecord & StoredRecord = {
      id: createId("q"),
      sourceStore: this.store,
      originalId,
      reason,
      raw,
      quarantinedAt: Date.now(),
    };
    await adapter.put("quarantine", record);
    if (originalId) await adapter.delete(this.store, originalId);
    emitStorageChange({ store: "quarantine", type: "put", id: record.id });
  }

  async list(): Promise<T[]> {
    const adapter = await this.adapter();
    let rows: unknown[];
    try {
      rows = await adapter.getAll(this.store);
    } catch (error) {
      throw toStorageError(error);
    }
    const docs: T[] = [];
    for (const raw of rows) {
      const outcome = this.validate(raw);
      if (outcome.ok && outcome.value) {
        docs.push(outcome.value);
        if (outcome.migrated) await adapter.put(this.store, outcome.value as unknown as StoredRecord).catch(() => undefined);
      } else {
        await this.quarantine(adapter, raw, outcome.reason ?? "Unknown validation error").catch(() => undefined);
      }
    }
    return docs.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async get(id: string): Promise<T | undefined> {
    const adapter = await this.adapter();
    const raw = await adapter.get(this.store, id);
    if (raw === undefined) return undefined;
    const outcome = this.validate(raw);
    if (!outcome.ok || !outcome.value) {
      await this.quarantine(adapter, raw, outcome.reason ?? "Unknown validation error").catch(() => undefined);
      throw new StorageError("corrupt", `This ${this.kind} could not be read and was moved to recovery. ${outcome.reason ?? ""}`.trim());
    }
    if (outcome.migrated) await adapter.put(this.store, outcome.value as unknown as StoredRecord);
    return outcome.value;
  }

  async getOrThrow(id: string): Promise<T> {
    const doc = await this.get(id);
    if (!doc) throw new StorageError("not-found", `The requested ${this.kind} does not exist in this browser.`);
    return doc;
  }

  /** Saves a document as-is (validating first). Updates `updatedAt` unless told not to. */
  async save(doc: T, options: { touch?: boolean } = {}): Promise<T> {
    const next = { ...doc, kind: this.kind, updatedAt: options.touch === false ? doc.updatedAt : Date.now() } as T;
    const outcome = this.validate(next);
    if (!outcome.ok || !outcome.value) {
      throw new StorageError("validation", `Refusing to save an invalid ${this.kind}: ${outcome.reason}`);
    }
    const adapter = await this.adapter();
    await adapter.put(this.store, outcome.value as unknown as StoredRecord);
    emitStorageChange({ store: this.store, type: "put", id: next.id });
    return outcome.value;
  }

  /** Inserts a new document, generating a fresh id if the id is already taken. */
  async create(doc: T): Promise<T> {
    const adapter = await this.adapter();
    let id = doc.id || createId(this.kind);
    while ((await adapter.get(this.store, id)) !== undefined) id = createId(this.kind);
    const now = Date.now();
    return this.save({ ...doc, id, createdAt: doc.createdAt || now, updatedAt: now } as T, { touch: false });
  }

  async update(id: string, patch: (doc: T) => T): Promise<T> {
    const current = await this.getOrThrow(id);
    return this.save(patch(current));
  }

  async rename(id: string, title: string): Promise<T> {
    return this.update(id, (doc) => ({ ...doc, title: title.trim() || doc.title }));
  }

  async duplicate(id: string, transform?: (copy: T) => T): Promise<T> {
    const source = await this.getOrThrow(id);
    const now = Date.now();
    let copy = { ...structuredCloneSafe(source), id: createId(this.kind), title: `${source.title} (copy)`, createdAt: now, updatedAt: now } as T;
    if (transform) copy = transform(copy);
    return this.create(copy);
  }

  async delete(id: string): Promise<void> {
    const adapter = await this.adapter();
    await adapter.delete(this.store, id);
    emitStorageChange({ store: this.store, type: "delete", id });
  }

  async exists(id: string): Promise<boolean> {
    const adapter = await this.adapter();
    return (await adapter.get(this.store, id)) !== undefined;
  }

  /**
   * Imports already-validated documents.
   * - `keep-both`: conflicting ids get a new id (never overwrites).
   * - `replace`: overwrites documents with the same id.
   * - `skip`: leaves existing documents untouched.
   */
  async importMany(docs: T[], strategy: "keep-both" | "replace" | "skip" = "keep-both"): Promise<{ imported: number; skipped: number; renamed: number }> {
    const adapter = await this.adapter();
    const existingIds = new Set(((await adapter.getAll(this.store)) as Array<{ id?: unknown }>).map((r) => String(r?.id)));
    const toWrite: StoredRecord[] = [];
    const seen = new Set<string>();
    let skipped = 0;
    let renamed = 0;
    for (const doc of docs) {
      const outcome = this.validate(doc);
      if (!outcome.ok || !outcome.value) {
        skipped += 1;
        continue;
      }
      let value = outcome.value;
      const conflict = existingIds.has(value.id) || seen.has(value.id);
      if (conflict) {
        if (strategy === "skip") {
          skipped += 1;
          continue;
        }
        if (strategy === "keep-both" || seen.has(value.id)) {
          value = { ...value, id: createId(this.kind) };
          renamed += 1;
        }
      }
      seen.add(value.id);
      toWrite.push(value as unknown as StoredRecord);
    }
    await adapter.putMany(this.store, toWrite);
    emitStorageChange({ store: this.store, type: "bulk" });
    return { imported: toWrite.length, skipped, renamed };
  }

  async clear(): Promise<void> {
    const adapter = await this.adapter();
    await adapter.clear(this.store);
    emitStorageChange({ store: this.store, type: "clear" });
  }
}

function structuredCloneSafe<T>(value: T): T {
  return typeof structuredClone === "function" ? structuredClone(value) : (JSON.parse(JSON.stringify(value)) as T);
}

/* ------------------------------- Quarantine API ------------------------------ */

export async function listQuarantine(getAdapter: () => Promise<StorageAdapter> = getStorage): Promise<QuarantinedRecord[]> {
  const adapter = await getAdapter();
  const rows = (await adapter.getAll("quarantine")) as QuarantinedRecord[];
  return rows.sort((a, b) => b.quarantinedAt - a.quarantinedAt);
}

export async function deleteQuarantined(id: string, getAdapter: () => Promise<StorageAdapter> = getStorage): Promise<void> {
  const adapter = await getAdapter();
  await adapter.delete("quarantine", id);
  emitStorageChange({ store: "quarantine", type: "delete", id });
}
