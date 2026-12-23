import type { Request, Response } from "express";
import { createDocument, deleteDocument, getDocumentById, getDocuments, startDocumentProcessing, updateDocument } from "../services/document.service.js";
import {
    createDocumentSchema,
    updateDocumentSchema,
    getDocumentsQuerySchema
} from "../validations/document.validation.js";
import { scheduleDocumentProcessing } from "../services/document-processing.service.js";

export const getDocumentsController = async (
    req: Request,
    res: Response
) => {
    try {
        // Validate query parameters
        const result = getDocumentsQuerySchema.safeParse(req.query);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid query parameters",
                errors: result.error.issues.map(issue => ({
                    field: issue.path.join("."),
                    message: issue.message
                }))
            });
        }

        // Fetch filtered and paginated documents
        const resultData = await getDocuments(result.data);

        return res.status(200).json({
            success: true,
            data: resultData.documents,
            pagination: resultData.pagination
        });

    } catch (error) {
        console.error("Get documents error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch documents"
        });
    }
};

export const createDocumentController = async (req: Request, res: Response) => {
    try {
        const result = createDocumentSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid document data",
                errors: result.error.issues.map(issue => ({
                    field: issue.path.join("."),
                    message: issue.message
                }))
            })
        }

        // Create new docuemnt using validated data
        const newDoc = await createDocument(result.data);
        res.status(201).json({
            success: true,
            message: "Document created successfully",
            data: newDoc
        })
    } catch (error) {
        console.error("Create document error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to create document"
        })
    }
}

export const updateDocumentController = async (
    req: Request<{ id: string }>,
    res: Response
) => {
    try {
        const { id } = req.params;

        // Validate request body
        const result = updateDocumentSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid document data",
                errors: result.error.issues.map(issue => ({
                    field: issue.path.join("."),
                    message: issue.message
                }))
            });
        }

        // Update document
        const updatedDoc = await updateDocument(id, result.data);

        if (!updatedDoc) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Document updated successfully",
            data: updatedDoc
        });

    } catch (error) {
        console.error("Update document error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update document"
        });
    }
};

export const deleteDocumentController = async (
    req: Request<{ id: string }>,
    res: Response
) => {
    try {
        const { id } = req.params;

        const deletedDocument = await deleteDocument(id);

        if (!deletedDocument) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Document deleted successfully",
            data: deletedDocument
        });

    } catch (error) {
        console.error("Delete document error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete document"
        });
    }
};

export const getDocumentByIdController = async (
    req: Request<{ id: string }>,
    res: Response
) => {
    try {
        const { id } = req.params;

        const document = await getDocumentById(id);

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: document
        });

    } catch (error) {
        console.error("Get document by ID error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch document"
        });
    }
};

export const processDocumentController = async (
    req: Request<{ id: string }>,
    res: Response
) => {
    try {
        const { id } = req.params;

        const document = await startDocumentProcessing(id);

        if (!document) {
            const existingDocument = await getDocumentById(id);

            if (!existingDocument) {
                return res.status(404).json({
                    success: false,
                    message: "Document not found"
                });
            }

            return res.status(409).json({
                success: false,
                message: `Document cannot be processed from status '${existingDocument.status}'`
            });
        }

        // Start background processing without blocking the response.
        scheduleDocumentProcessing(id);

        return res.status(202).json({
            success: true,
            message: "Document processing started",
            data: document
        });
    } catch (error) {
        console.error("Error starting document processing:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to start document processing"
        });
    }
};
