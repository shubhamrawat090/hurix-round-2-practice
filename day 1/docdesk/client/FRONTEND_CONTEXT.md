# DocDesk Frontend — Existing Architecture Context

> Purpose: Describe the current frontend architecture so an LLM can build on it rather than rewrite it.
> Frontend root: `day 1/docdesk/client`

## Stack

- React 19 + TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`)
- Linting: `oxlint` (`npm run lint`), build: `tsc -b && vite build`
- No data-fetching libraries (no React Query / SWR / Zustand); plain `fetch` + React state
- `.env`: `VITE_API_BASE_URL=http://localhost:5000/api`

## Folder Structure (excluding `node_modules` and `dist`)

```text
client/
├── .env
├── .gitignore
├── .oxlintrc.json
├── index.html
├── package.json
├── package-lock.json
├── README.md
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── vite.config.ts
├── public/
│   ├── favicon.svg
│   └── icons.svg
└── src/
    ├── main.tsx
    ├── index.css
    ├── App.tsx
    ├── components/
    │   ├── DocumentForm.tsx
    │   ├── DocumentList.tsx
    │   └── DocumentStatus.tsx
    ├── services/
    │   └── documentApi.ts
    └── types/
        └── document.ts
```

Notes:
- There is **no `src/hooks/` directory** and **no custom hooks** anywhere in `src/`.
- `src/App.tsx` owns all document state, search/filter/pagination state, loading/error states, and mutation handlers.
- `src/components/DocumentList.tsx` is a presentational table component; it does not fetch data itself.

---

## 1. Document API / Service File — `src/services/documentApi.ts`

```ts
import type {
  Document,
  CreateDocumentInput,
  UpdateDocumentInput,
  DocumentStatusType,
} from "../types/document";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5000/api";

interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export interface DocumentPagination {
  page: number;
  limit: number;
  totalDocuments: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedDocuments {
  documents: Document[];
  pagination: DocumentPagination;
}

export interface GetDocumentsParams {
  search?: string;
  status?: DocumentStatusType;
  page?: number;
  limit?: number;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const result: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMessage =
      typeof result === "object" &&
        result !== null &&
        "message" in result &&
        typeof result.message === "string"
        ? result.message
        : `Request failed: ${response.status}`;

    throw new Error(errorMessage);
  }

  return result as T;
}

export const documentApi = {
  async getAll(
    params: GetDocumentsParams = {},
    signal?: AbortSignal
  ): Promise<PaginatedDocuments> {
    const queryParams = new URLSearchParams();

    if (params.search) {
      queryParams.set("search", params.search);
    }

    if (params.status) {
      queryParams.set("status", params.status);
    }

    if (params.page !== undefined) {
      queryParams.set("page", String(params.page));
    }

    if (params.limit !== undefined) {
      queryParams.set("limit", String(params.limit));
    }

    const queryString = queryParams.toString();
    const endpoint = queryString
      ? `/documents?${queryString}`
      : "/documents";

    const result = await request<
      ApiResponse<Document[]> & {
        pagination?: DocumentPagination;
      }
    >(endpoint, { signal });

    if (!result.data || !result.pagination) {
      throw new Error("Invalid documents response from server");
    }

    return {
      documents: result.data,
      pagination: result.pagination,
    };
  },

  async create(
    input: CreateDocumentInput
  ): Promise<Document> {
    const result = await request<ApiResponse<Document>>(
      "/documents",
      {
        method: "POST",
        body: JSON.stringify(input),
      }
    );

    if (!result.data) {
      throw new Error(
        result.message || "Failed to create document"
      );
    }

    return result.data;
  },

  async updateStatus(
    id: string,
    input: UpdateDocumentInput
  ): Promise<Document> {
    const result = await request<ApiResponse<Document>>(
      `/documents/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      }
    );

    if (!result.data) {
      throw new Error(
        result.message || "Failed to update document"
      );
    }

    return result.data;
  },

  async delete(id: string): Promise<void> {
    await request(`/documents/${id}`, {
      method: "DELETE",
    });
  },
};
```

Key API contract details:
- `GET /documents?search=&status=&page=&limit=` returns `{ success?, message?, data: Document[], pagination: DocumentPagination }`.
- `POST /documents` takes `CreateDocumentInput`, returns `{ data: Document }`.
- `PATCH /documents/:id` takes `UpdateDocumentInput`, returns `{ data: Document }`.
- `DELETE /documents/:id` returns no data payload.
- `getAll` accepts an optional `AbortSignal` so callers can cancel in-flight requests.

---

## 2. Document TypeScript Interface / Type — `src/types/document.ts`

```ts
export type DocumentType = "PDF" | "DOCX" | "TXT";

export type DocumentStatusType =
  | "uploaded"
  | "processing"
  | "completed"
  | "failed";

export interface Document {
  id: string;
  title: string;
  fileName: string;
  type: DocumentType;
  status: DocumentStatusType;
  createdAt: string;
}

export interface CreateDocumentInput {
  title: string;
  fileName: string;
  type: DocumentType;
}

export interface UpdateDocumentInput {
  status: DocumentStatusType;
}
```

Service-layer types exported from `src/services/documentApi.ts`: `DocumentPagination`, `PaginatedDocuments`, `GetDocumentsParams`.

---

## 3. Main Document List Component — `src/components/DocumentList.tsx`

```tsx
import type {
  Document,
  DocumentStatusType,
} from "../types/document";

import DocumentStatus from "./DocumentStatus";

interface Props {
  documents: Document[];
  updatingId: string | null;
  deletingId: string | null;

  onStatusChange: (
    id: string,
    status: DocumentStatusType
  ) => void;

  onDelete: (id: string) => void;
}

const typeStyles = {
  PDF: "bg-red-50 text-red-700",
  DOCX: "bg-blue-50 text-blue-700",
  TXT: "bg-slate-100 text-slate-700",
};

export default function DocumentList({
  documents,
  updatingId,
  deletingId,
  onStatusChange,
  onDelete,
}: Props) {
  if (documents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-2xl">
          📄
        </div>

        <h3 className="font-semibold text-slate-800">
          No documents found
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Add a document or try a different search.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[850px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <th className="px-5 py-3 font-semibold">Document</th>
            <th className="px-5 py-3 font-semibold">File name</th>
            <th className="px-5 py-3 font-semibold">Type</th>
            <th className="px-5 py-3 font-semibold">Status</th>
            <th className="px-5 py-3 font-semibold">Created</th>
            <th className="px-5 py-3 font-semibold">Actions</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {documents.map((doc) => (
            <tr
              key={doc.id}
              className="transition hover:bg-slate-50"
            >
              <td className="px-5 py-4">
                <span className="font-semibold text-slate-800">
                  {doc.title}
                </span>
              </td>

              <td className="px-5 py-4 text-slate-500">
                {doc.fileName}
              </td>

              <td className="px-5 py-4">
                <span
                  className={`rounded-md px-2 py-1 text-xs font-semibold ${typeStyles[doc.type]}`}
                >
                  {doc.type}
                </span>
              </td>

              <td className="px-5 py-4">
                <DocumentStatus
                  status={doc.status}
                  disabled={updatingId === doc.id}
                  onChange={(status) =>
                    onStatusChange(doc.id, status)
                  }
                />
              </td>

              <td className="px-5 py-4 text-slate-500">
                {new Date(doc.createdAt).toLocaleDateString()}
              </td>

              <td className="px-5 py-4">
                <button
                  type="button"
                  disabled={deletingId === doc.id}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Are you sure you want to delete "${doc.title}"?`
                      )
                    ) {
                      onDelete(doc.id);
                    }
                  }}
                  className="rounded-md px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {deletingId === doc.id
                    ? "Deleting..."
                    : "Delete"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

### Supporting component rendered by `DocumentList` — `src/components/DocumentStatus.tsx`

```tsx
import type { DocumentStatusType } from "../types/document";

interface Props {
  status: DocumentStatusType;
  onChange: (status: DocumentStatusType) => void;
  disabled?: boolean;
}

const statusOptions: DocumentStatusType[] = [
  "uploaded",
  "processing",
  "completed",
  "failed",
];
ring-amber-200",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  failed: "bg-red-50 text-red-700 ring-red-200",
};

export default function DocumentStatus({
  status,
  onChange,
  disabled = false,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${statusStyles[status]}`}
      >
        {status}
      </span>

      <select
        value={status}
        disabled={disabled}
        onChange={(e) =>
          onChange(e.target.value as DocumentStatusType)
        }
        aria-label="Change document status"
        className="max-w-28 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-600 outline-none focus:border-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {statusOptions.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}
```

---

## 4. Custom Hooks Used for Fetching Documents

**There are none.** No `src/hooks/` folder and no custom hooks (`use*` modules) exist in the frontend.

Document fetching currently lives inline in `src/App.tsx` inside a `useEffect` using `AbortController`, with a `refreshKey` counter used to re-trigger fetches after mutations. Search is debounced with a second `useEffect` (350 ms). `PAGE_SIZE = 10`.

Full `src/App.tsx` is included below so the existing state management, fetching, search/filter/pagination, and mutation patterns are clear:

```tsx
import { useEffect, useState } from "react";

import DocumentForm from "./components/DocumentForm";
import DocumentList from "./components/DocumentList";

import { documentApi } from "./services/documentApi";

import type {
  Document,
  CreateDocumentInput,
  DocumentStatusType,
} from "./types/document";

import type { DocumentPagination } from "./services/documentApi";

const PAGE_SIZE = 10;

export default function App() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [pagination, setPagination] =
    useState<DocumentPagination | null>(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState<DocumentStatusType | "">("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [fetchError, setFetchError] = useState("");

  // Debounce search input to avoid a request on every keystroke.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);

    return () => window.clearTimeout(timeoutId);
  }, [search]);

  // Fetch documents using server-side search, filtering and pagination.
  useEffect(() => {
    const controller = new AbortController();

    const fetchDocuments = async () => {
      try {
        setLoading(true);
        setFetchError("");

        const result = await documentApi.getAll(
          {
            search: debouncedSearch || undefined,
            status: status || undefined,
            page,
            limit: PAGE_SIZE,
          },
          controller.signal
        );

        const lastPage = Math.max(result.pagination.totalPages, 1);

        if (page > lastPage) {
          setPage(lastPage);
          return;
        }

        setDocuments(result.documents);
        setPagination(result.pagination);
      } catch (err) {
        if (controller.signal.aborted) return;

        setFetchError(
          err instanceof Error
            ? err.message
            : "Failed to fetch documents"
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void fetchDocuments();

    return () => controller.abort();
  }, [debouncedSearch, status, page, refreshKey]);

  // Refresh the current server-side result.
  const refreshDocuments = () => {
    setRefreshKey((previous) => previous + 1);
  };

  // Create document.
  const handleCreate = async (input: CreateDocumentInput) => {
    try {
      setCreating(true);
      setError("");

      await documentApi.create(input);

      // A newly created document is generally at the beginning.
      setPage(1);
      refreshDocuments();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to create document"
      );

const statusStyles: Record<DocumentStatusType, string> = {
  uploaded: "bg-sky-50 text-sky-700 ring-sky-200",
  processing: "bg-amber-50 text-amber-700 
      throw err;
    } finally {
      setCreating(false);
    }
  };

  // Update status.
  const handleStatusChange = async (
    id: string,
    newStatus: DocumentStatusType
  ) => {
    try {
      setUpdatingId(id);
      setError("");

      await documentApi.updateStatus(id, {
        status: newStatus,
      });

      refreshDocuments();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to update document status"
      );
    } finally {
      setUpdatingId(null);
    }
  };

  // Delete document.
  const handleDelete = async (id: string) => {
    try {
      setDeletingId(id);
      setError("");

      await documentApi.delete(id);

      refreshDocuments();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to delete document"
      );
    } finally {
      setDeletingId(null);
    }
  };

  const completedCount = documents.filter(
    (doc) => doc.status === "completed"
  ).length;

  const processingCount = documents.filter(
    (doc) => doc.status === "processing"
  ).length;

  const totalPages = pagination?.totalPages ?? 0;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">

        {/* Header */}
        <header className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-lg font-bold text-white">
                D
              </div>

              <h1 className="text-2xl font-bold tracking-tight">
                DocDesk
              </h1>
            </div>

            <p className="mt-2 text-sm text-slate-500">
              Document management dashboard
            </p>
          </div>
        </header>

        {/* Summary cards */}
        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">
              Matching documents
            </p>
            <p className="mt-2 text-2xl font-bold">
              {pagination?.totalDocuments ?? 0}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">
              Processing (this page)
            </p>
            <p className="mt-2 text-2xl font-bold text-amber-600">
              {processingCount}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">
              Completed (this page)
            </p>
            <p className="mt-2 text-2xl font-bold text-emerald-600">
              {completedCount}
            </p>
          </div>
        </section>

        {/* Add document */}
        <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="text-lg font-semibold">
              Add a document
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Register a document in your library.
            </p>
          </div>

          <DocumentForm
            onSubmit={handleCreate}
            loading={creating}
          />
        </section>

        {/* Document library */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">

          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <h2 className="text-lg font-semibold">
                Document Library
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                View, search and manage your documents.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search documents..."
                className="w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:max-w-xs"
              />

              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as DocumentStatusType | "");
                  setPage(1);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:w-44"
                aria-label="Filter documents by status"
              >
                <option value="">All statuses</option>
                <option value="uploaded">Uploaded</option>
                <option value="processing">Processing</option>
                <option value="completed">Completed</option>
                <option value="failed">Failed</option>
              </select>
            </div>
          </div>

          {/* API error */}
          {error && (
            <div
              role="alert"
              className="mx-5 mt-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <span>{error}</span>

              <button
                type="button"
                onClick={() => setError("")}
                className="shrink-0 font-semibold hover:text-red-900"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Loading and error states */}
          {loading ? (
            <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-500">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
              Loading documents...
            </div>
          ) : fetchError ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-4 text-center">
              <div className="text-3xl">⚠️</div>

              <h3 className="font-semibold text-slate-800">
                Couldn't load documents
              </h3>

              <p className="text-sm text-slate-500">
                {fetchError}
              </p>

              <button
                type="button"
                onClick={refreshDocuments}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              <DocumentList
                documents={documents}
                updatingId={updatingId}
                deletingId={deletingId}
                onStatusChange={handleStatusChange}
                onDelete={handleDelete}
              />

              {/* Pagination */}
              {pagination && totalPages > 0 && (
                <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row">
                  <p className="text-sm text-slate-500">
                    Page {page} of {totalPages}
                    <span className="mx-2">·</span>
                    {pagination.totalDocuments} matching documents
                  </p>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setPage((current) => current - 1)}
                      disabled={!pagination.hasPreviousPage || loading}
                      className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Previous
                    </button>

                    <span className="text-sm font-medium text-slate-700">
                      {page} / {totalPages}
                    </span>

                    <button
                      type="button"
                      onClick={() => setPage((current) => current + 1)}
                      disabled={!pagination.hasNextPage || loading}
                      className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}

              {/* Empty result footer */}
              {pagination && totalPages === 0 && (
                <div className="border-t border-slate-100 px-5 py-3 text-center text-xs text-slate-500">
                  No matching documents.
                </div>
              )}
            </>
          )}
        </section>

      </div>
    </main>
  );
}
```

---

## 5. Supporting Form Component — `src/components/DocumentForm.tsx`

Included for completeness of the create flow (`onSubmit` rethrows API errors so the parent displays them):

```tsx
import { useState, type FormEvent } from "react";

import type {
  CreateDocumentInput,
  DocumentType,
} from "../types/document";

interface Props {
  onSubmit: (input: CreateDocumentInput) => Promise<void>;
  loading: boolean;
}

export default function DocumentForm({
  onSubmit,
  loading,
}: Props) {
  const [title, setTitle] = useState("");
  const [fileName, setFileName] = useState("");
  const [type, setType] = useState<DocumentType>("PDF");

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!title.trim() || !fileName.trim()) {
      return;
    }

    try {
      await onSubmit({
        title: title.trim(),
        fileName: fileName.trim(),
        type,
      });

      setTitle("");
      setFileName("");
      setType("PDF");
    } catch {
      // The parent component handles and displays API errors.
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <label
            htmlFor="title"
            className="text-sm font-medium text-slate-700"
          >
            Document title
          </label>

          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Annual Report 2026"
            required
            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="fileName"
            className="text-sm font-medium text-slate-700"
          >
            File name
          </label>

          <input
            id="fileName"
            type="text"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            placeholder="annual-report.pdf"
            required
            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="type"
            className="text-sm font-medium text-slate-700"
          >
            Document type
          </label>

          <select
            id="type"
            value={type}
            onChange={(e) =>
              setType(e.target.value as DocumentType)
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="PDF">PDF</option>
            <option value="DOCX">DOCX</option>
            <option value="TXT">TXT</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Adding..." : "+ Add Document"}
          </button>
        </div>
      </div>
    </form>
  );
}
```
