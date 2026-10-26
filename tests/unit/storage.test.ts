import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { createIndexedDbAdapter, createMemoryAdapter, openDatabase, type StorageAdapter, type StoredRecord } from "@/lib/storage/adapter";
import { __setStorageForTesting } from "@/lib/storage/database";
import { describeStorageError, StorageError, toStorageError } from "@/lib/storage/errors";
import { subscribeStorageChanges } from "@/lib/storage/events";
import { __resetPreferencesCacheForTesting, DEFAULT_PREFERENCES, getPreferences, parsePreferences, PREFERENCES_KEY, setPreferences } from "@/lib/storage/preferences";
import { DocumentRepository, listQuarantine, migrateRecord, type BaseDocument } from "@/lib/storage/repository";

interface TestDoc extends BaseDocument {
  body: string;
  priority: number;
}

const schema = z.object({
  id: z.string().min(1),
  kind: z.literal("note"),
  schemaVersion: z.literal(2),
  title: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
  body: z.string(),
  priority: z.number(),
}) as unknown as z.ZodType<TestDoc>;

function makeRepo(adapter: StorageAdapter) {
  return new DocumentRepository<TestDoc>({
    store: "notes",
    kind: "note",
    schema,
    currentVersion: 2,
    // v1 had no priority field.
    migrations: { 1: (doc) => ({ ...doc, priority: 0 }) },
    getAdapter: async () => adapter,
  });
}

const doc = (id: string, extra: Partial<TestDoc> = {}): TestDoc & StoredRecord => ({ id, kind: "note", schemaVersion: 2, title: `Doc ${id}`, createdAt: 1, updatedAt: 1, body: "hello", priority: 1, ...extra });

describe.each([
  ["memory", () => Promise.resolve(createMemoryAdapter())],
  ["indexeddb", async () => createIndexedDbAdapter(await openDatabase(indexedDB, `test-${Math.random()}`, 1))],
] as const)("DocumentRepository (%s adapter)", (_name, factory) => {
  let adapter: StorageAdapter;
  let repo: DocumentRepository<TestDoc>;

  beforeEach(async () => {
    adapter = await factory();
    repo = makeRepo(adapter);
  });

  it("creates, reads, updates and deletes", async () => {
    const created = await repo.create(doc("a"));
    expect(await repo.get("a")).toEqual(created);
    await repo.update("a", (d) => ({ ...d, body: "changed" }));
    expect((await repo.get("a"))?.body).toBe("changed");
    await repo.delete("a");
    expect(await repo.get("a")).toBeUndefined();
  });

  it("lists newest first", async () => {
    await adapter.put("notes", doc("old", { updatedAt: 10 }));
    await adapter.put("notes", doc("new", { updatedAt: 20 }));
    expect((await repo.list()).map((d) => d.id)).toEqual(["new", "old"]);
  });

  it("prevents duplicate ids on create", async () => {
    await repo.create(doc("same"));
    const second = await repo.create(doc("same", { body: "other" }));
    expect(second.id).not.toBe("same");
    expect(await repo.list()).toHaveLength(2);
  });

  it("refuses to save invalid documents", async () => {
    await expect(repo.save({ ...doc("x"), priority: "high" as unknown as number })).rejects.toBeInstanceOf(StorageError);
  });

  it("migrates old records on read and writes them back", async () => {
    await adapter.put("notes", { id: "v1", kind: "note", schemaVersion: 1, title: "Old", createdAt: 1, updatedAt: 1, body: "x" });
    const [migrated] = await repo.list();
    expect(migrated).toMatchObject({ id: "v1", schemaVersion: 2, priority: 0 });
    expect(await adapter.get("notes", "v1")).toMatchObject({ schemaVersion: 2, priority: 0 });
  });

  it("quarantines corrupt records instead of dropping them", async () => {
    await adapter.put("notes", { id: "broken", kind: "note", schemaVersion: 2, title: 42 });
    await adapter.put("notes", doc("ok"));
    const list = await repo.list();
    expect(list.map((d) => d.id)).toEqual(["ok"]);
    const quarantine = await listQuarantine(async () => adapter);
    expect(quarantine).toHaveLength(1);
    expect(quarantine[0]).toMatchObject({ sourceStore: "notes", originalId: "broken" });
    expect(quarantine[0]?.raw).toMatchObject({ id: "broken", title: 42 });
  });

  it("rejects documents from a newer schema version", () => {
    expect(repo.validate({ ...doc("n"), schemaVersion: 3 }).reason).toMatch(/newer version/);
  });

  it("duplicates with a new id and title suffix", async () => {
    await repo.create(doc("orig"));
    const copy = await repo.duplicate("orig");
    expect(copy.id).not.toBe("orig");
    expect(copy.title).toBe("Doc orig (copy)");
  });

  it("imports with keep-both, skip and replace strategies", async () => {
    await repo.create(doc("x", { body: "local" }));
    const incoming = [doc("x", { body: "imported" }), doc("y")];
    expect(await repo.importMany(incoming, "skip")).toEqual({ imported: 1, skipped: 1, renamed: 0 });
    expect((await repo.get("x"))?.body).toBe("local");
    const keepBoth = await repo.importMany([doc("x", { body: "imported" })], "keep-both");
    expect(keepBoth.renamed).toBe(1);
    expect((await repo.list()).filter((d) => d.body === "imported")).toHaveLength(1);
    await repo.importMany([doc("x", { body: "replaced" })], "replace");
    expect((await repo.get("x"))?.body).toBe("replaced");
  });

  it("emits change events for writes", async () => {
    const seen: string[] = [];
    const off = subscribeStorageChanges((c) => seen.push(`${c.store}:${c.type}`));
    await repo.create(doc("e"));
    await repo.delete("e");
    off();
    expect(seen).toEqual(["notes:put", "notes:delete"]);
  });
});

describe("migrateRecord", () => {
  it("runs migrations in order without mutating input", () => {
    const input = { schemaVersion: 1, a: 1 };
    const out = migrateRecord(input, 3, { 1: (d) => ({ ...d, b: 2 }), 2: (d) => ({ ...d, c: 3 }) });
    expect(out).toEqual({ ok: true, migrated: true, value: { schemaVersion: 3, a: 1, b: 2, c: 3 } });
    expect(input).toEqual({ schemaVersion: 1, a: 1 });
  });
  it("fails clearly when a migration is missing or throws", () => {
    expect(migrateRecord({ schemaVersion: 1 }, 2, {})).toMatchObject({ ok: false });
    expect(migrateRecord({ schemaVersion: 1 }, 2, { 1: () => { throw new Error("boom"); } })).toMatchObject({ ok: false, reason: expect.stringContaining("boom") });
    expect(migrateRecord("nope", 1)).toMatchObject({ ok: false });
  });
});

describe("storage errors", () => {
  it("maps quota errors to a friendly message", () => {
    const err = toStorageError(new DOMException("full", "QuotaExceededError"));
    expect(err.kind).toBe("quota");
    expect(describeStorageError(err)).toMatch(/full/);
  });

  it("surfaces failures from a broken adapter", async () => {
    const failing: StorageAdapter = {
      ...createMemoryAdapter(),
      put: async () => {
        throw toStorageError(new DOMException("full", "QuotaExceededError"));
      },
    };
    const repo = makeRepo(failing);
    await expect(repo.create(doc("q"))).rejects.toMatchObject({ kind: "quota" });
  });

  it("the shared storage can be swapped for an isolated adapter", async () => {
    const memory = createMemoryAdapter();
    __setStorageForTesting(memory);
    const { getStorage } = await import("@/lib/storage/database");
    expect(await getStorage()).toBe(memory);
    __setStorageForTesting(null);
  });
});

describe("preferences", () => {
  beforeEach(() => {
    localStorage.clear();
    __resetPreferencesCacheForTesting();
  });

  it("falls back to defaults for missing or corrupt data", () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences("{not json")).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences(JSON.stringify({ theme: "purple", editorFontSize: 999 }))).toMatchObject({ theme: "system", editorFontSize: 14 });
  });

  it("persists updates to localStorage", () => {
    setPreferences({ theme: "dark" });
    expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY)!)).toMatchObject({ theme: "dark" });
    __resetPreferencesCacheForTesting();
    expect(getPreferences().theme).toBe("dark");
  });
});
