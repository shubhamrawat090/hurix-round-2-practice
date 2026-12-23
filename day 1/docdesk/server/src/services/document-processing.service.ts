
import { DocumentModel } from "../models/document.model.js";

const PROCESSING_DELAY_MS = 3000;

/**
 * Simulates document processing.
 * In a real application, this would perform operations
 * such as parsing, extraction, or OCR.
 */
const simulateProcessing = async (): Promise<void> => {
    await new Promise<void>((resolve) => {
        setTimeout(resolve, PROCESSING_DELAY_MS);
    });
};

/**
 * Executes document processing in the background.
 *
 * Successful processing changes the status to completed.
 * Failed processing changes the status to failed.
 *
 * Errors are caught here so they never become
 * unhandled promise rejections.
 */
export const processDocumentInBackground = async (
    documentId: string,
    processor: () => Promise<void> = simulateProcessing
): Promise<void> => {
    try {
        await processor();

        await DocumentModel.updateOne(
            {
                _id: documentId,
                status: "processing"
            },
            {
                $set: { status: "completed" }
            }
        );

        console.log(
            `Document processing completed: ${documentId}`
        );
    } catch (error) {
        console.error(
            `Document processing failed: ${documentId}`,
            error
        );

        await DocumentModel.updateOne(
            {
                _id: documentId,
                status: "processing"
            },
            {
                $set: { status: "failed" }
            }
        );
    }
};

const pendingTasks = new Set<Promise<void>>();

export const scheduleDocumentProcessing = (
    documentId: string,
    processor: () => Promise<void> = simulateProcessing
): void => {
    const task = processDocumentInBackground(
        documentId,
        processor
    ).catch((error) => {
        console.error("Unexpected background processing error:", error);
    });

    pendingTasks.add(task);

    void task.then(() => {
        pendingTasks.delete(task);
    });
};

export const waitForPendingDocumentProcessing = async (): Promise<void> => {
    await Promise.all([...pendingTasks]);
};
