import { useEffect, useMemo, useState } from "react";

import DocumentForm from "./components/DocumentForm";
import DocumentList from "./components/DocumentList";

import { documentApi } from "./services/documentApi";

import type {
  Document,
  CreateDocumentInput,
  DocumentStatusType,
} from "./types/document";

export default function App() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [fetchError, setFetchError] = useState("");

  // Fetch all documents.
  const fetchDocuments = async () => {
    try {
      setLoading(true);
      setFetchError("");

      const data = await documentApi.getAll();
      setDocuments(data);
    } catch (err) {
      setFetchError(
        err instanceof Error
          ? err.message
          : "Failed to fetch documents"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchDocuments();
  }, []);

  // Create document.
  const handleCreate = async (input: CreateDocumentInput) => {
    try {
      setCreating(true);
      setError("");

      const created = await documentApi.create(input);

      setDocuments((prev) => [created, ...prev]);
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
    status: DocumentStatusType
  ) => {
    try {
      setUpdatingId(id);
      setError("");

      const updated = await documentApi.updateStatus(id, {
        status,
      });

      setDocuments((prev) =>
        prev.map((doc) => (doc.id === id ? updated : doc))
      );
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

      setDocuments((prev) =>
        prev.filter((doc) => doc.id !== id)
      );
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

  // Search by title or filename.
  const filteredDocuments = useMemo(() => {
    const query = search.toLowerCase().trim();

    if (!query) return documents;

    return documents.filter(
      (doc) =>
        doc.title.toLowerCase().includes(query) ||
        doc.fileName.toLowerCase().includes(query)
    );
  }, [documents, search]);

  const completedCount = documents.filter(
    (doc) => doc.status === "completed"
  ).length;

  const processingCount = documents.filter(
    (doc) => doc.status === "processing"
  ).length;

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
              Total documents
            </p>
            <p className="mt-2 text-2xl font-bold">
              {documents.length}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">
              Processing
            </p>
            <p className="mt-2 text-2xl font-bold text-amber-600">
              {processingCount}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">
              Completed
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

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documents..."
              className="w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:max-w-xs"
            />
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

          {/* Loading */}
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
                onClick={() => void fetchDocuments()}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                Retry
              </button>
            </div>
          ) : (
            <DocumentList
              documents={filteredDocuments}
              updatingId={updatingId}
              deletingId={deletingId}
              onStatusChange={handleStatusChange}
              onDelete={handleDelete}
            />
          )}

          {/* Footer */}
          {!loading && (
            <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
              Showing {filteredDocuments.length} of{" "}
              {documents.length} documents
            </div>
          )}
        </section>

      </div>
    </main>
  );
}