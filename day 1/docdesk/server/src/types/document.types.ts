export interface Document {
    id: string;
    title: string;
    fileName: string;
    type: "PDF" | "DOCX" | "TXT";
    status: "uploaded" | "processing" | "completed" | "failed";
    createdAt: string;
}

// Fields accepted from the client
export type CreateDocumentInput = Pick<Document, "title" | "fileName" | "type">

export type UpdateDocumentInput = Partial<
    Pick<Document, "title" | "fileName" | "type" | "status">
>;

export interface PaginatedDocuments {
    documents: Document[];
    pagination: {
        page: number;
        limit: number;
        totalDocuments: number;
        totalPages: number;
        hasNextPage: boolean;
        hasPreviousPage: boolean;
    };
}
