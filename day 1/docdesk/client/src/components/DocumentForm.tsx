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