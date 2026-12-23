
import type {
    CreateDocumentInput,
    Document,
    PaginatedDocuments,
    UpdateDocumentInput
} from "../types/document.types.js";

import { DocumentModel } from "../models/document.model.js";
import { GetDocumentsQuery } from "../validations/document.validation.js";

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

const escapeRegex = (value: string): string => {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Get all documents
export const getDocuments = async (
    query: GetDocumentsQuery
): Promise<PaginatedDocuments> => {

    const { search, status, page, limit } = query;

    // Build MongoDB filter dynamically
    const filter: Record<string, unknown> = {};

    if (status) {
        filter.status = status;
    }

    if (search) {
        const escapedSearch = escapeRegex(search);

        filter.$or = [
            { title: { $regex: escapedSearch, $options: "i" } },
            { fileName: { $regex: escapedSearch, $options: "i" } }
        ];
    }

    // Calculate pagination offset
    const skip = (page - 1) * limit;

    // Fetch documents and count matching documents in parallel
    const [documents, totalDocuments] = await Promise.all([
        DocumentModel.find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip(skip)
            .limit(limit),

        DocumentModel.countDocuments(filter)
    ]);

    const totalPages = Math.ceil(totalDocuments / limit);

    return {
        documents: documents.map(toDocumentResponse),
        pagination: {
            page,
            limit,
            totalDocuments,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1
        }
    };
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
    const updatedDocument = await DocumentModel.findOneAndUpdate(
        {
            _id: id,
            status: { $ne: "processing" }
        },
        updates,
        {
            returnDocument: "after",
            runValidators: true
        }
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


/**
 * Atomically moves a document from uploaded/failed to processing.
 *
 * Returns null if the document doesn't exist or cannot
 * transition to processing from its current state.
 */
export const startDocumentProcessing = async (
    id: string
): Promise<Document | null> => {
    const document = await DocumentModel.findOneAndUpdate(
        {
            _id: id,
            status: { $in: ["uploaded", "failed"] }
        },
        {
            $set: { status: "processing" }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );

    if (!document) {
        return null;
    }

    return toDocumentResponse(document);
};

