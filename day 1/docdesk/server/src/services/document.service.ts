
import type {
    CreateDocumentInput,
    Document,
    UpdateDocumentInput
} from "../types/document.types.js";

import { DocumentModel } from "../models/document.model.js";

// Convert a Mongoose document into the API response format
const toDocumentResponse = (doc: {
    _id: { toString(): string };
    title: string;
    fileName: string;
    type: Document["type"];
    status: Document["status"];
    createdAt: Date;
}): Document => ({
    id: doc._id.toString(),
    title: doc.title,
    fileName: doc.fileName,
    type: doc.type,
    status: doc.status,
    createdAt: doc.createdAt.toISOString()
});

// GET all documents
export const getDocuments = async (): Promise<Document[]> => {
    const documents = await DocumentModel.find().sort({ createdAt: -1 });

    return documents.map(toDocumentResponse);
};

// CREATE a document
export const createDocument = async (
    input: CreateDocumentInput
): Promise<Document> => {
    const createdDoc = await DocumentModel.create({
        title: input.title,
        fileName: input.fileName,
        type: input.type,
        status: "uploaded"
    });

    return toDocumentResponse(createdDoc);
};

// UPDATE a document
export const updateDocument = async (
    id: string,
    updates: UpdateDocumentInput
): Promise<Document | null> => {
    const updatedDocument = await DocumentModel.findByIdAndUpdate(
        id,
        updates,
        { returnDocument: "after", runValidators: true }
    );

    if (!updatedDocument) {
        return null;
    }

    return toDocumentResponse(updatedDocument);
};

// DELETE a document
export const deleteDocument = async (
    id: string
): Promise<Document | null> => {
    const deletedDoc = await DocumentModel.findByIdAndDelete(id);

    if (!deletedDoc) {
        return null;
    }

    return toDocumentResponse(deletedDoc);
};

// GET a document by ID
export const getDocumentById = async (
    id: string
): Promise<Document | null> => {
    const document = await DocumentModel.findById(id);

    if (!document) {
        return null;
    }

    return toDocumentResponse(document);
};
