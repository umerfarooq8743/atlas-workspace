import { createZip, extractEntry, listZip } from "../domain/archive";
import type { ArchiveInput, ArchiveListing, CreateResult } from "../domain/archive";

export type ArchiveRequest = { kind: "create"; files: ArchiveInput[] } | { kind: "list"; bytes: Uint8Array } | { kind: "extract"; bytes: Uint8Array; name: string };
export type ArchiveResult = { kind: "create"; result: CreateResult } | { kind: "list"; result: ArchiveListing } | { kind: "extract"; result: Uint8Array };
export type ArchiveResponse = { ok: true; value: ArchiveResult } | { ok: false; error: string };

self.onmessage = (event: MessageEvent<ArchiveRequest>) => {
  const request = event.data;
  try {
    let value: ArchiveResult;
    if (request.kind === "create") value = { kind: "create", result: createZip(request.files) };
    else if (request.kind === "list") value = { kind: "list", result: listZip(request.bytes) };
    else value = { kind: "extract", result: extractEntry(request.bytes, request.name) };
    self.postMessage({ ok: true, value } satisfies ArchiveResponse);
  } catch (error) {
    self.postMessage({ ok: false, error: error instanceof Error ? error.message : "Could not process the archive." } satisfies ArchiveResponse);
  }
};
