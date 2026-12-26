import { afterEach, describe, expect, it, vi } from "vitest";
import { FOLIO_EVENTS, recordFolioEvent } from "@/lib/folio-funnel";
import { createDocumentRecord, createMemoryRepository, sanitizeRecord, type DocumentRecord } from "@/storage";
import { createRemoteRepository } from "@/storage/remote";
import { MemoryStorage } from "@/test/memory-storage";
import { usePortfolioStore } from "./portfolio-store";
import {
  bootWorkspace,
  copyDocument,
  createDocument,
  deleteDocument,
  disposeWorkspace,
  flushWorkspace,
  switchDocument,
} from "./workspace";

vi.mock("@/lib/folio-funnel", async (original) => ({ ...(await original<object>()), recordFolioEvent: vi.fn() }));

const state = () => usePortfolioStore.getState();

afterEach(async () => {
  await disposeWorkspace();
  vi.mocked(recordFolioEvent).mockClear();
});

async function bootWith(records: DocumentRecord[], activeId?: string) {
  const repository = createMemoryRepository();
  for (const record of records) {
    await repository.put(record);
  }
  if (activeId) {
    await repository.setActiveId(activeId);
  }
  await bootWorkspace({
    openRepository: async () => ({ repository, problem: null }),
    storage: new MemoryStorage(),
    saveDelayMs: 60_000,
    preferenceDelayMs: 0,
    requestPersistence: () => undefined,
    now: () => 5_000,
  });
  return repository;
}

describe("copying a résumé", () => {
  it("counts each copy made once, with nothing about it", async () => {
    const original = createDocumentRecord({ source: "# Maya Okafor", name: "Maya Okafor" }, 1_000);
    await bootWith([original], original.id);
    await createDocument(); // A new, empty résumé is not a copy.
    await switchDocument(original.id);
    expect(recordFolioEvent).not.toHaveBeenCalled();

    const pressed = copyDocument({ title: "Maya Okafor, Acme", jobAdText: "Acme is hiring" });
    void copyDocument({ title: "Maya Okafor, Acme", jobAdText: "Acme is hiring" }); // A second press.
    await pressed;
    expect(vi.mocked(recordFolioEvent).mock.calls).toEqual([[FOLIO_EVENTS.copyMade]]);
    await copyDocument({ title: "Maya Okafor, Beta" });
    expect(recordFolioEvent).toHaveBeenCalledTimes(2);
  });

  it("does not count a copy that could not be saved", async () => {
    const original = createDocumentRecord({ source: "# Maya Okafor" }, 1_000);
    const repository = await bootWith([original], original.id);
    repository.put = async () => { throw new Error("full"); };
    expect(await copyDocument({ title: "Maya Okafor, Acme" })).toBeNull();
    expect(recordFolioEvent).not.toHaveBeenCalled();
  });

  it("keeps the design of an older original when the copy's design changes", async () => {
    // Saved before designs were kept per résumé: no `theme` of its own.
    const original: DocumentRecord = {
      id: "doc-old",
      title: "",
      name: "Maya Okafor",
      source: "# Maya Okafor\n",
      formatPreference: "auto",
      createdAt: 1_000,
      updatedAt: 2_000,
    };
    const repository = await bootWith([original], original.id);
    const shown = state().theme;
    const other = shown === "craft" ? "classic" : "craft";

    await copyDocument({ title: "Maya Okafor, Acme" });
    state().setTheme(other);
    await flushWorkspace();
    await switchDocument(original.id);

    expect(state().theme).toBe(shown);
    expect(await repository.get(original.id)).toEqual({ ...original, theme: shown });
  });

  it("copies text, design, and format options without changing the original", async () => {
    const original: DocumentRecord = {
      id: "doc-original",
      title: "",
      name: "Maya Okafor",
      source: "# Maya Okafor\n\n## Skills\n- Excel\n",
      formatPreference: "markdown",
      theme: "classic",
      createdAt: 1_000,
      updatedAt: 2_000,
    };
    const repository = await bootWith([original], original.id);

    const copyId = await copyDocument({ title: "Maya Okafor, Acme" });
    expect(copyId).toBeTruthy();
    expect(copyId).not.toBe(original.id);

    // Copy is now active with identical text, design, and format options.
    expect(state().activeDocumentId).toBe(copyId);
    expect(state().source).toBe(original.source);
    expect(state().theme).toBe("classic");
    expect(state().formatPreference).toBe("markdown");
    expect(state().savedJobAdText).toBeNull();

    // Edit the copy's text, design, and format preference.
    usePortfolioStore.getState().setSource("# Maya Okafor\n\n## Skills\n- Excel, Outlook\n");
    usePortfolioStore.getState().setTheme("craft");
    usePortfolioStore.getState().setFormatPreference("text");
    await flushWorkspace();

    // Original record in storage is completely untouched.
    const storedOriginal = await repository.get(original.id);
    expect(storedOriginal?.source).toBe(original.source);
    expect(storedOriginal?.theme).toBe("classic");
    expect(storedOriginal?.formatPreference).toBe("markdown");
    expect(storedOriginal?.title).toBe("");

    // Switching back to original restores its original text, theme, and format preference.
    await switchDocument(original.id);
    expect(state().source).toBe(original.source);
    expect(state().theme).toBe("classic");
    expect(state().formatPreference).toBe("markdown");
  });

  it("does not save job ad text unless opted in, and deleting the copy deletes kept ad text", async () => {
    const original: DocumentRecord = {
      id: "doc-base",
      title: "Maya Okafor",
      name: "Maya Okafor",
      source: "# Maya Okafor",
      formatPreference: "auto",
      createdAt: 1_000,
      updatedAt: 1_000,
    };
    const repository = await bootWith([original], original.id);

    // Copy WITHOUT opting in to keep the job ad.
    const noAdCopyId = await copyDocument({ title: "Maya Okafor, Beta" });
    expect(noAdCopyId).toBeTruthy();
    expect((await repository.get(noAdCopyId!))?.jobAdText).toBeUndefined();
    expect(state().savedJobAdText).toBeNull();

    // Copy WITH opting in to keep the job ad on this device.
    const adText = "Acme Corp — Office Administrator. Must know Outlook and Excel.";
    const withAdCopyId = await copyDocument({ title: "Maya Okafor, Acme", jobAdText: adText });
    expect(withAdCopyId).toBeTruthy();
    expect(state().savedJobAdText).toBe(adText);
    expect((await repository.get(withAdCopyId!))?.jobAdText).toBe(adText);

    // Original still has no saved job ad text.
    expect((await repository.get(original.id))?.jobAdText).toBeUndefined();

    // Deleting the copy permanently removes both the copy and its saved job ad text.
    await deleteDocument(withAdCopyId!);
    expect(await repository.get(withAdCopyId!)).toBeNull();
    expect(state().savedJobAdText).toBeNull();
  });

  it("never sends device-only jobAdText over the network in remote repository", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const remote = createRemoteRepository({ fetchImpl: fetchMock as unknown as typeof fetch });
    await remote.put({
      id: "doc-1",
      title: "Maya Okafor, Acme",
      name: "Maya Okafor",
      source: "# Maya Okafor",
      formatPreference: "auto",
      theme: "classic",
      jobAdText: "Private pasted job ad text",
      createdAt: 100,
      updatedAt: 100,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const sentBody = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(sentBody.jobAdText).toBeUndefined();
    expect(sentBody.theme).toBe("classic");
  });

  it("copies the résumé that was open when asked, even if another is opened while it saves", async () => {
    const a: DocumentRecord = { id: "a", title: "A", name: "A", source: "# A", formatPreference: "markdown", theme: "classic", createdAt: 1, updatedAt: 1 };
    const b: DocumentRecord = { ...a, id: "b", title: "B", name: "B", source: "# B", theme: "craft" };
    const repository = await bootWith([a, b], "a");
    const put = repository.put.bind(repository);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    repository.put = async (record) => {
      if (record.id === "a") await held;
      return put(record);
    };
    state().setSource("# A, edited");
    const copying = copyDocument({ title: "A copy", jobAdText: "Ad for A" });
    expect(copyDocument({ title: "A copy", jobAdText: "Ad for A" })).toBe(copying); // A second press.
    await switchDocument("b");
    release();
    const id = await copying;

    expect(await repository.get(id!)).toMatchObject({ title: "A copy", name: "A", source: "# A, edited", theme: "classic", jobAdText: "Ad for A" });
    expect(state().activeDocumentId).toBe("b");
    expect(state().source).toBe("# B");
    expect(state().documents.map((document) => document.id).sort()).toEqual(["a", "b", id].sort());
    expect(await repository.get("b")).toEqual(b);
  });

  it("gives a copy of another résumé its own answer while the first is still being saved", async () => {
    const a = createDocumentRecord({ source: "# A", title: "A", theme: "classic" }, 1000);
    const b = createDocumentRecord({ source: "# B", title: "B", theme: "craft" }, 1000);
    const repository = await bootWith([a, b], a.id);
    const put = repository.put.bind(repository);
    let release = () => {};
    const busy = new Promise<void>((resolve) => (release = resolve));
    repository.put = async (record) => {
      if (record.id !== a.id && record.id !== b.id) await busy;
      return put(record);
    };
    const first = copyDocument({ title: "A copy", jobAdText: "Ad for A" });
    await switchDocument(b.id);
    const second = copyDocument({ title: "B copy", jobAdText: "Ad for B" });
    release();
    const [idA, idB] = [await first, await second];

    expect(idB).not.toBe(idA);
    expect(await repository.get(idA!)).toMatchObject({ title: "A copy", source: "# A", theme: "classic", jobAdText: "Ad for A" });
    expect(await repository.get(idB!)).toMatchObject({ title: "B copy", source: "# B", theme: "craft", jobAdText: "Ad for B" });
    expect((await repository.list()).length).toBe(4);
    expect(state().activeDocumentId).toBe(idB);
  });

  it("still loads old saved résumés that have no theme or jobAdText fields", async () => {
    // Shape written by pre-NEON-17 builds (no `theme`, no `jobAdText`).
    const legacyRecord = {
      id: "legacy-doc-1",
      title: "Old Resume",
      name: "Jordan Lee",
      source: "# Jordan Lee\n\n## Experience\n- Warehouse Associate",
      formatPreference: "markdown",
      createdAt: 500,
      updatedAt: 900,
    };

    const sanitized = sanitizeRecord(legacyRecord);
    expect(sanitized).toEqual(legacyRecord);
    expect(sanitized?.theme).toBeUndefined();
    expect(sanitized?.jobAdText).toBeUndefined();

    const repository = await bootWith([sanitized!], sanitized!.id);
    expect(state().status).toBe("ready");
    expect(state().activeDocumentId).toBe("legacy-doc-1");
    expect(state().source).toBe(legacyRecord.source);
    expect(state().formatPreference).toBe("markdown");
    expect(state().savedJobAdText).toBeNull();

    // Flushing without edits must not mutate the legacy record's updatedAt.
    await flushWorkspace();
    expect((await repository.get("legacy-doc-1"))?.updatedAt).toBe(900);
  });
});
