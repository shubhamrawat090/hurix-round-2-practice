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