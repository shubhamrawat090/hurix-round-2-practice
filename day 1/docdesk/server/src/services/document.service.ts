import { randomUUID } from "node:crypto"
import type { CreateDocumentInput, Document, UpdateDocumentInput } from "../types/document.types.js"

let documents: Document[] = []

export const getDocuments = async () => {
    // TODO: Replace with database query

    return documents
}

export const createDocument = async (input: CreateDocumentInput) => {
    const newDoc: Document = {
        id: randomUUID(),
        title: input.title,
        fileName: input.fileName,
        type: input.type,
        status: "uploaded",
        createdAt: new Date().toISOString()
    }

    documents.push(newDoc);

    return newDoc;
}

export const updateDocument = async (
    id: string,
    updates: UpdateDocumentInput
): Promise<Document | null> => {
    const index = documents.findIndex(
        (doc) => doc.id === id
    );

    if (index === -1) {
        return null;
    }

    const existingDocument = documents[index];

    const updatedDocument = {
        ...existingDocument,
        ...updates
    };

    documents[index] = updatedDocument;

    return updatedDocument;
};


export const deleteDocument = async (
    id: string
): Promise<Document | null> => {

    const documentIndex = documents.findIndex(
        doc => doc.id === id
    );

    if (documentIndex === -1) {
        return null;
    }

    const [deletedDocument] = documents.splice(documentIndex, 1);

    return deletedDocument;
};


