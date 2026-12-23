import type { DocumentStatusType } from "../types/document";

interface Props {
  status: DocumentStatusType;
  onChange: (status: DocumentStatusType) => void;
  disabled?: boolean;
}

const statusOptions: DocumentStatusType[] = [
  "uploaded",
  "completed",
  "failed",
];

const statusStyles: Record<DocumentStatusType, string> = {
  uploaded: "bg-sky-50 text-sky-700 ring-sky-200",
  processing: "bg-amber-50 text-amber-700 ring-amber-200",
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
        {statusOptions.includes(status)
          ? statusOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))
          : (
            <option value={status} disabled>
              {status}
            </option>
          )}
      </select>
    </div>
  );
}