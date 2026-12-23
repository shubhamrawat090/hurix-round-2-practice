
import { useEffect, useRef, useState } from "react";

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
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [fetchError, setFetchError] = useState("");

  const isPollingRefresh = useRef(false);
  const pollingRequestInProgress = useRef(false);
  const activeFetchRequest = useRef<object | null>(null);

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
    const requestToken = {};

    activeFetchRequest.current = requestToken;

    const fetchDocuments = async () => {
      try {
        if (!isPollingRefresh.current) {
          setLoading(true);
        }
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
        // Only the active request can reset the shared flags.
        if (activeFetchRequest.current === requestToken) {
          if (!controller.signal.aborted) {
            setLoading(false);
          }

          isPollingRefresh.current = false;
          pollingRequestInProgress.current = false;
        }
      }
    };

    void fetchDocuments();

    return () => {
      controller.abort();

      // Invalidate this request so its finally block
      // cannot modify flags owned by a newer request.
      if (activeFetchRequest.current === requestToken) {
        activeFetchRequest.current = null;
      }
    }
  }, [debouncedSearch, status, page, refreshKey]);

  // Poll documents while background processing is active.
  useEffect(() => {
    const hasProcessingDocuments = documents.some(
      (doc) => doc.status === "processing"
    );

    if (!hasProcessingDocuments) {
      return;
    }

    const intervalId = window.setInterval(() => {
      // Prevent overlapping polling requests.
      if (pollingRequestInProgress.current) {
        return;
      }

      pollingRequestInProgress.current = true;
      isPollingRefresh.current = true;

      setRefreshKey((previous) => previous + 1);
    }, 2000);

    return () => window.clearInterval(intervalId);
  }, [documents]);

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

  // Start document processing.
  const handleProcess = async (id: string) => {
    try {
      setProcessingId(id);
      setError("");

      const processedDocument = await documentApi.process(id);

      // Update the document immediately without waiting for polling.
      setDocuments((previousDocuments) =>
        previousDocuments.map((doc) =>
          doc.id === id ? processedDocument : doc
        )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to start document processing"
      );
    } finally {
      setProcessingId(null);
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
                processingId={processingId}
                onProcess={handleProcess}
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
