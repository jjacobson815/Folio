import { sanitizeRecord, sortSummaries, type DocumentRecord, type DocumentRepository, type DocumentSummary } from "./documents";

export interface RemoteRepositoryOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

function sanitizeSummary(value: unknown): DocumentSummary | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || !record.id) return null;
  const createdAt = typeof record.createdAt === "number" && Number.isFinite(record.createdAt) ? record.createdAt : 0;
  const updatedAt = typeof record.updatedAt === "number" && Number.isFinite(record.updatedAt) ? record.updatedAt : createdAt;
  return {
    id: record.id,
    title: typeof record.title === "string" ? record.title : "",
    name: typeof record.name === "string" ? record.name : "",
    createdAt,
    updatedAt,
  };
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body?.error === "string" && body.error.trim().length > 0) {
      return body.error;
    }
  } catch {
    // Ignore JSON parse failures on non-JSON error responses.
  }
  return `Remote repository request failed with status ${response.status}`;
}

export function createRemoteRepository(options: RemoteRepositoryOptions = {}): DocumentRepository {
  const base = (options.baseUrl ?? "/api/hub/documents").replace(/\/+$/, "");
  const fetchFn = options.fetchImpl ?? globalThis.fetch;

  return {
    kind: "remote",
    async list() {
      const response = await fetchFn(base, {
        method: "GET",
        headers: { accept: "application/json" },
      });
      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }
      const data: unknown = await response.json();
      if (!Array.isArray(data)) return [];
      const summaries: DocumentSummary[] = [];
      for (const item of data) {
        const summary = sanitizeSummary(item);
        if (summary) summaries.push(summary);
      }
      return sortSummaries(summaries);
    },

    async get(id: string) {
      const response = await fetchFn(`${base}/${encodeURIComponent(id)}`, {
        method: "GET",
        headers: { accept: "application/json" },
      });
      if (response.status === 404) {
        return null;
      }
      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }
      const data: unknown = await response.json();
      return sanitizeRecord(data);
    },

    async put(record: DocumentRecord) {
      // Job ad text stays on the device and is never sent over the network.
      const remoteRecord = { ...record };
      delete remoteRecord.jobAdText;
      const response = await fetchFn(`${base}/${encodeURIComponent(record.id)}`, {
        method: "PUT",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(remoteRecord),
      });
      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }
    },

    async delete(id: string) {
      const response = await fetchFn(`${base}/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { accept: "application/json" },
      });
      if (response.status === 404) {
        return;
      }
      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }
    },

    async getActiveId() {
      const response = await fetchFn(`${base}/active`, {
        method: "GET",
        headers: { accept: "application/json" },
      });
      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }
      const data = (await response.json()) as { activeId?: unknown };
      return typeof data?.activeId === "string" && data.activeId.length > 0 ? data.activeId : null;
    },

    async setActiveId(id: string) {
      const response = await fetchFn(`${base}/active`, {
        method: "PUT",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ activeId: id }),
      });
      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }
    },
  };
}
