import type {
  Document,
  DocumentStatusType,
} from "../types/document";

import DocumentStatus from "./DocumentStatus";

interface Props {
  documents: Document[];
  updatingId: string | null;
  deletingId: string | null;
  processingId: string | null;

  onProcess: (id: string) => void;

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
  processingId,
  onStatusChange,
  onDelete,
  onProcess,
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
                {(doc.status === "uploaded" || doc.status === "failed") && (
                  <button
                    type="button"
                    disabled={processingId === doc.id}
                    onClick={() => onProcess(doc.id)}
                    className="mr-2 rounded-md px-3 py-1.5 text-xs font-semibold text-blue-600 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {processingId === doc.id ? "Starting..." : "Process"}
                  </button>
                )}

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