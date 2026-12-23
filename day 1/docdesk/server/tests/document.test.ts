
import "dotenv/config";

import mongoose from "mongoose";
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import request from "supertest";

import app from "../src/app.js";
import { DocumentModel } from "../src/models/document.model.js";
import * as documentProcessingService from "../src/services/document-processing.service.js";

const {
    processDocumentInBackground,
    waitForPendingDocumentProcessing
} = documentProcessingService;

const TEST_DB_URI = process.env.MONGODB_TEST_URI;

if (!TEST_DB_URI) {
    throw new Error("MONGODB_TEST_URI is not defined in .env");
}

const validDocument = {
    title: "Test Document",
    fileName: "test-document.pdf",
    type: "PDF" as const
};

const createTestDocuments = async () => {
    await DocumentModel.create([
        {
            title: "Invoice January",
            fileName: "invoice-jan.pdf",
            type: "PDF",
            status: "completed"
        },
        {
            title: "Invoice February",
            fileName: "invoice-feb.pdf",
            type: "PDF",
            status: "processing"
        },
        {
            title: "Annual Report",
            fileName: "annual-report.pdf",
            type: "PDF",
            status: "completed"
        },
        {
            title: "Meeting Notes",
            fileName: "meeting-notes.txt",
            type: "TXT",
            status: "uploaded"
        },
        {
            title: "Project Proposal",
            fileName: "proposal.docx",
            type: "DOCX",
            status: "failed"
        }
    ]);
};

// Connect to the test database
beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
});

// Clear documents before every test
beforeEach(async () => {
    await DocumentModel.deleteMany({});
});

// Disconnect after all tests
afterAll(async () => {
    await waitForPendingDocumentProcessing();
    await DocumentModel.deleteMany({});
    await mongoose.disconnect();
});

describe("Document API - CRUD Operations", () => {

    // GET DOCUMENTS
    describe("GET /api/documents", () => {

        it("should return 200 and an empty array", async () => {
            const response = await request(app)
                .get("/api/documents");

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toEqual([]);
        });

        it("should return 200 and all documents", async () => {
            await DocumentModel.create(validDocument);

            const response = await request(app)
                .get("/api/documents");

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveLength(1);
            expect(response.body.data[0].title).toBe(validDocument.title);
            expect(response.body.data[0].id).toBeDefined();
        });

        // Search Tests
        it("should search documents by title case-insensitively", async () => {
            await createTestDocuments();

            const response = await request(app)
                .get("/api/documents?search=INVOICE");

            expect(response.status).toBe(200);
            expect(response.body.data).toHaveLength(2);
            expect(response.body.pagination.totalDocuments).toBe(2);
        });

        it("should search documents by fileName", async () => {
            await createTestDocuments();

            const response = await request(app)
                .get("/api/documents?search=meeting-notes");

            expect(response.status).toBe(200);
            expect(response.body.data).toHaveLength(1);
            expect(response.body.data[0].fileName).toBe("meeting-notes.txt");
        });

        // Status Filtering Tests
        it("should filter documents by status", async () => {
            await createTestDocuments();

            const response = await request(app)
                .get("/api/documents?status=completed");

            expect(response.status).toBe(200);
            expect(response.body.data).toHaveLength(2);
            expect(response.body.data.every(
                (doc: { status: string }) => doc.status === "completed"
            )).toBe(true);
        });

        // Combined Search and Status Test
        it("should combine search and status filters", async () => {
            await createTestDocuments();

            const response = await request(app)
                .get("/api/documents?search=invoice&status=completed");

            expect(response.status).toBe(200);
            expect(response.body.data).toHaveLength(1);
            expect(response.body.data[0].title).toBe("Invoice January");
        });

        // Pagination tests
        it("should return the requested page and pagination metadata", async () => {
            await createTestDocuments();

            const response = await request(app)
                .get("/api/documents?page=2&limit=2");

            expect(response.status).toBe(200);
            expect(response.body.data).toHaveLength(2);
            expect(response.body.pagination).toEqual({
                page: 2,
                limit: 2,
                totalDocuments: 5,
                totalPages: 3,
                hasNextPage: true,
                hasPreviousPage: true
            });
        });

        it("should return an empty array when the requested page exceeds available pages", async () => {
            await createTestDocuments();

            const response = await request(app)
                .get("/api/documents?page=10&limit=2");

            expect(response.status).toBe(200);
            expect(response.body.data).toEqual([]);
            expect(response.body.pagination.totalDocuments).toBe(5);
            expect(response.body.pagination.totalPages).toBe(3);
            expect(response.body.pagination.hasNextPage).toBe(false);
            expect(response.body.pagination.hasPreviousPage).toBe(true);
        });

        // Invalid Query Parameter Tests
        it("should reject an invalid status filter", async () => {
            const response = await request(app)
                .get("/api/documents?status=unknown");

            expect(response.status).toBe(400);
        });

        it("should reject an invalid page number", async () => {
            const response = await request(app)
                .get("/api/documents?page=0");

            expect(response.status).toBe(400);
        });

        it("should accept the maximum limit of 50", async () => {
            const response = await request(app)
                .get("/api/documents?limit=50");

            expect(response.status).toBe(200);
            expect(response.body.pagination.limit).toBe(50);
        });

        it("should reject a limit greater than 50", async () => {
            const response = await request(app)
                .get("/api/documents?limit=51");

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });

        it("should reject non-integer pagination values", async () => {
            const response = await request(app)
                .get("/api/documents?page=1.5");

            expect(response.status).toBe(400);
        });

        it("should treat a dot as a literal search character", async () => {
            await DocumentModel.create({
                title: "Report.v2",
                fileName: "report-v2.pdf",
                type: "PDF",
                status: "completed"
            });

            const response = await request(app)
                .get("/api/documents")
                .query({ search: "." });

            expect(response.status).toBe(200);
            expect(response.body.data).toHaveLength(1);
            expect(response.body.data[0].title).toBe("Report.v2");
        });

        it("should treat .* as literal text instead of a wildcard", async () => {
            await DocumentModel.create({
                title: "Report.*",
                fileName: "report.pdf",
                type: "PDF",
                status: "completed"
            });

            await DocumentModel.create({
                title: "Annual Report",
                fileName: "annual-report.pdf",
                type: "PDF",
                status: "completed"
            });

            const response = await request(app)
                .get("/api/documents")
                .query({ search: ".*" });

            expect(response.status).toBe(200);
            expect(response.body.data).toHaveLength(1);
            expect(response.body.data[0].title).toBe("Report.*");
        });

        it("should search for C++ literally", async () => {
            await DocumentModel.create({
                title: "C++ Programming",
                fileName: "programming.pdf",
                type: "PDF",
                status: "completed"
            });

            const response = await request(app)
                .get("/api/documents")
                .query({ search: "C++" });

            expect(response.status).toBe(200);
            expect(response.body.data).toHaveLength(1);
            expect(response.body.data[0].title).toBe("C++ Programming");
        });

        it("should search special characters in file names", async () => {
            await DocumentModel.create({
                title: "Programming Notes",
                fileName: "C++-Guide.pdf",
                type: "PDF",
                status: "completed"
            });

            const response = await request(app)
                .get("/api/documents")
                .query({ search: "C++" });

            expect(response.status).toBe(200);
            expect(response.body.data).toHaveLength(1);
            expect(response.body.data[0].fileName).toBe("C++-Guide.pdf");
        });

        // Sorting Test
        it("should sort documents deterministically when createdAt is identical", async () => {
            const timestamp = new Date("2026-12-22T10:00:00.000Z");

            const firstDocument = await DocumentModel.create({
                title: "First Document",
                fileName: "first.pdf",
                type: "PDF",
                status: "completed",
                createdAt: timestamp
            });

            const secondDocument = await DocumentModel.create({
                title: "Second Document",
                fileName: "second.pdf",
                type: "PDF",
                status: "completed",
                createdAt: timestamp
            });

            const thirdDocument = await DocumentModel.create({
                title: "Third Document",
                fileName: "third.pdf",
                type: "PDF",
                status: "completed",
                createdAt: timestamp
            });

            const response = await request(app)
                .get("/api/documents");

            expect(response.status).toBe(200);

            const expectedIds = [
                firstDocument._id.toString(),
                secondDocument._id.toString(),
                thirdDocument._id.toString()
            ].sort().reverse();

            const actualIds = response.body.data.map(
                (document: { id: string }) => document.id
            );

            expect(actualIds).toEqual(expectedIds);
        });
    });

    // GET DOCUMENT BY ID
    describe("GET /api/documents/:id", () => {

        it("should return 200 and the requested document", async () => {
            const document = await DocumentModel.create(validDocument);

            const response = await request(app)
                .get(`/api/documents/${document._id}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.id).toBe(document._id.toString());
            expect(response.body.data.title).toBe(validDocument.title);
            expect(response.body.data.fileName).toBe(validDocument.fileName);
            expect(response.body.data.type).toBe(validDocument.type);
            expect(response.body.data.status).toBe("uploaded");
            expect(response.body.data.createdAt).toBeDefined();
        });

        it("should reject invalid IDs before querying the database", async () => {
            const findByIdSpy = vi.spyOn(DocumentModel, "findById");

            const response = await request(app)
                .get("/api/documents/invalid-id");

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
            expect(findByIdSpy).not.toHaveBeenCalled();

            findByIdSpy.mockRestore();
        });

        it("should return 404 when the document does not exist", async () => {
            const nonExistentId = new mongoose.Types.ObjectId().toString();

            const response = await request(app)
                .get(`/api/documents/${nonExistentId}`);

            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
        });
    });

    // CREATE DOCUMENT
    describe("POST /api/documents", () => {

        it("should create a document and return 201", async () => {
            const response = await request(app)
                .post("/api/documents")
                .send(validDocument);

            expect(response.status).toBe(201);
            expect(response.body.success).toBe(true);
            expect(response.body.data.title).toBe(validDocument.title);
            expect(response.body.data.fileName).toBe(validDocument.fileName);
            expect(response.body.data.type).toBe(validDocument.type);
            expect(response.body.data.status).toBe("uploaded");
            expect(response.body.data.id).toBeDefined();
            expect(response.body.data.createdAt).toBeDefined();

            const savedDocument = await DocumentModel.findById(
                response.body.data.id
            );

            expect(savedDocument).not.toBeNull();
        });

        it("should return 400 when required fields are missing", async () => {
            const response = await request(app)
                .post("/api/documents")
                .send({
                    title: "Missing fields"
                });

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });

        it("should return 400 when document type is invalid", async () => {
            const response = await request(app)
                .post("/api/documents")
                .send({
                    title: "Test Document",
                    fileName: "test-document.xyz",
                    type: "EXCEL"
                });

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });
    });

    // UPDATE DOCUMENT
    describe("PATCH /api/documents/:id", () => {

        it("should update a document and return 200", async () => {
            const document = await DocumentModel.create(validDocument);

            const response = await request(app)
                .patch(`/api/documents/${document._id}`)
                .send({
                    status: "completed"
                });

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.status).toBe("completed");
            expect(response.body.data.id).toBe(document._id.toString());
        });

        it("should reject invalid IDs before querying the database", async () => {
            const findByIdAndUpdateSpy = vi.spyOn(
                DocumentModel,
                "findByIdAndUpdate"
            );

            const response = await request(app)
                .patch("/api/documents/invalid-id")
                .send({ status: "completed" });

            expect(response.status).toBe(400);
            expect(findByIdAndUpdateSpy).not.toHaveBeenCalled();

            findByIdAndUpdateSpy.mockRestore();
        });

        it("should return 404 when document does not exist", async () => {
            const nonExistentId = new mongoose.Types.ObjectId().toString();

            const response = await request(app)
                .patch(`/api/documents/${nonExistentId}`)
                .send({
                    status: "completed"
                });

            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
        });

        it("should return 400 when update data is invalid", async () => {
            const document = await DocumentModel.create(validDocument);

            const response = await request(app)
                .patch(`/api/documents/${document._id}`)
                .send({
                    status: "invalid-status"
                });

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });

        it("should return 400 when update body is empty", async () => {
            const document = await DocumentModel.create(validDocument);

            const response = await request(app)
                .patch(`/api/documents/${document._id}`)
                .send({});

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });

        it("should return 400 when update contains unknown fields", async () => {
            const document = await DocumentModel.create(validDocument);

            const response = await request(app)
                .patch(`/api/documents/${document._id}`)
                .send({
                    status: "completed",
                    randomField: "hello"
                });

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });

        it("should reject the entire update when valid and unknown fields are mixed", async () => {
            const document = await DocumentModel.create(validDocument);

            const response = await request(app)
                .patch(`/api/documents/${document._id}`)
                .send({
                    status: "completed",
                    unknownField: "hello"
                });

            expect(response.status).toBe(400);

            const unchangedDocument = await DocumentModel.findById(
                document._id
            );

            expect(unchangedDocument?.status).toBe("uploaded");
        });

        it("should update updatedAt when document is modified", async () => {
            const document = await DocumentModel.create(validDocument);

            const originalUpdatedAt = document.updatedAt.getTime();

            await new Promise(resolve => setTimeout(resolve, 20));

            const response = await request(app)
                .patch(`/api/documents/${document._id}`)
                .send({
                    status: "completed"
                });

            expect(response.status).toBe(200);

            const updatedDocument = await DocumentModel.findById(
                document._id
            );

            expect(updatedDocument).not.toBeNull();

            expect(updatedDocument!.updatedAt.getTime())
                .toBeGreaterThan(originalUpdatedAt);
        });

        it("should update the document title", async () => {
            const document = await DocumentModel.create(validDocument);

            const response = await request(app)
                .patch(`/api/documents/${document._id}`)
                .send({
                    title: "Updated Document Title"
                });

            expect(response.status).toBe(200);
            expect(response.body.data.title).toBe("Updated Document Title");
        });

        it("should reject attempts to modify the document ID", async () => {
            const document = await DocumentModel.create(validDocument);
            const anotherId = new mongoose.Types.ObjectId().toString();

            const response = await request(app)
                .patch(`/api/documents/${document._id}`)
                .send({
                    id: anotherId,
                    status: "completed"
                });

            expect(response.status).toBe(400);

            const unchangedDocument = await DocumentModel.findById(document._id);

            expect(unchangedDocument).not.toBeNull();
            expect(unchangedDocument!.status).toBe("uploaded");
        });

        it("should reject attempts to modify createdAt", async () => {
            const document = await DocumentModel.create(validDocument);
            const originalCreatedAt = document.createdAt.getTime();

            const response = await request(app)
                .patch(`/api/documents/${document._id}`)
                .send({
                    createdAt: new Date("2020-01-01").toISOString(),
                    status: "completed"
                });

            expect(response.status).toBe(400);

            const unchangedDocument = await DocumentModel.findById(document._id);

            expect(unchangedDocument).not.toBeNull();
            expect(unchangedDocument!.createdAt.getTime()).toBe(originalCreatedAt);
            expect(unchangedDocument!.status).toBe("uploaded");
        });

        it("should preserve createdAt when a document is updated", async () => {
            const document = await DocumentModel.create(validDocument);
            const originalCreatedAt = document.createdAt.getTime();

            await new Promise(resolve => setTimeout(resolve, 20));

            const response = await request(app)
                .patch(`/api/documents/${document._id}`)
                .send({
                    status: "completed"
                });

            expect(response.status).toBe(200);

            const updatedDocument = await DocumentModel.findById(document._id);

            expect(updatedDocument).not.toBeNull();
            expect(updatedDocument!.createdAt.getTime()).toBe(originalCreatedAt);
            expect(updatedDocument!.updatedAt.getTime())
                .toBeGreaterThan(document.updatedAt.getTime());
        });

        it("should reject manually setting status to processing", async () => {
            const document = await DocumentModel.create(validDocument);

            const response = await request(app)
                .patch(`/api/documents/${document._id}`)
                .send({
                    status: "processing"
                });

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);

            const unchangedDocument = await DocumentModel.findById(document._id);

            expect(unchangedDocument?.status).toBe("uploaded");
        });

        it("should reject updates to a document currently processing", async () => {
            const document = await DocumentModel.create({
                ...validDocument,
                status: "processing"
            });

            const response = await request(app)
                .patch(`/api/documents/${document._id}`)
                .send({
                    status: "failed"
                });

            expect(response.status).toBe(404);

            const unchangedDocument = await DocumentModel.findById(document._id);

            expect(unchangedDocument?.status).toBe("processing");
        });
    });

    // DELETE DOCUMENT
    describe("DELETE /api/documents/:id", () => {

        it("should delete a document and return 200", async () => {
            const document = await DocumentModel.create(validDocument);

            const response = await request(app)
                .delete(`/api/documents/${document._id}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.id).toBe(document._id.toString());

            const deletedDocument = await DocumentModel.findById(
                document._id
            );

            expect(deletedDocument).toBeNull();
        });

        it("should reject invalid IDs before querying the database", async () => {
            const findByIdAndDeleteSpy = vi.spyOn(
                DocumentModel,
                "findByIdAndDelete"
            );

            const response = await request(app)
                .delete("/api/documents/invalid-id");

            expect(response.status).toBe(400);
            expect(findByIdAndDeleteSpy).not.toHaveBeenCalled();

            findByIdAndDeleteSpy.mockRestore();
        });

        it("should return 404 when document does not exist", async () => {
            const nonExistentId = new mongoose.Types.ObjectId().toString();

            const response = await request(app)
                .delete(`/api/documents/${nonExistentId}`);

            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
        });
    });

    // INVALID JSON
    describe("JSON Parsing", () => {

        it("should return 400 when request contains malformed JSON", async () => {
            const response = await request(app)
                .post("/api/documents")
                .set("Content-Type", "application/json")
                .send('{"title": "Test Document", "type": "PDF",}');

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe(
                "Invalid JSON request body"
            );
        });
    });

    // PROCESSING WORKFLOW
    describe("POST /api/documents/:id/process", () => {
        // Test 1: Invalid ID
        it("should return 400 when document ID is invalid", async () => {
            const response = await request(app)
                .post("/api/documents/invalid-id/process");

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });

        // Test 2: Nonexistent document
        it("should return 404 when document does not exist", async () => {
            const nonExistentId = new mongoose.Types.ObjectId().toString();

            const response = await request(app)
                .post(`/api/documents/${nonExistentId}/process`);

            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
        });

        // Test 3: Uploaded document accepts processing
        it("should accept processing for an uploaded document", async () => {
            const document = await DocumentModel.create(validDocument);

            const response = await request(app)
                .post(`/api/documents/${document._id}/process`);

            expect(response.status).toBe(202);
            expect(response.body.success).toBe(true);
            expect(response.body.message).toBe("Document processing started");
            expect(response.body.data.id).toBe(document._id.toString());
            expect(response.body.data.status).toBe("processing");
        });

        // Test 4: Already processing returns 409
        it("should return 409 when document is already processing", async () => {
            const document = await DocumentModel.create({
                ...validDocument,
                status: "processing"
            });

            const response = await request(app)
                .post(`/api/documents/${document._id}/process`);

            expect(response.status).toBe(409);
            expect(response.body.success).toBe(false);
        });

        // Test 5: Already completed returns 409
        it("should return 409 when document is already completed", async () => {
            const document = await DocumentModel.create({
                ...validDocument,
                status: "completed"
            });

            const response = await request(app)
                .post(`/api/documents/${document._id}/process`);

            expect(response.status).toBe(409);
            expect(response.body.success).toBe(false);
        });

        // Test 6: Failed document can be retried
        it("should allow retrying a failed document", async () => {
            const document = await DocumentModel.create({
                ...validDocument,
                status: "failed"
            });

            const response = await request(app)
                .post(`/api/documents/${document._id}/process`);

            expect(response.status).toBe(202);
            expect(response.body.success).toBe(true);
            expect(response.body.data.status).toBe("processing");
        });

        // Test 7: Concurrent requests cannot start duplicate processing
        it("should prevent duplicate processing from concurrent requests", async () => {
            const document = await DocumentModel.create(validDocument);

            const [responseA, responseB] = await Promise.all([
                request(app)
                    .post(`/api/documents/${document._id}/process`),

                request(app)
                    .post(`/api/documents/${document._id}/process`)
            ]);

            const statuses = [
                responseA.status,
                responseB.status
            ].sort();

            expect(statuses).toEqual([202, 409]);

            const updatedDocument = await DocumentModel.findById(document._id);

            expect(updatedDocument?.status).toBe("processing");
        });

        // Test 8: Successful background processing
        it("should mark a document as completed after successful processing", async () => {
            const document = await DocumentModel.create({
                title: "Test Document",
                fileName: "test-document.pdf",
                type: "PDF",
                status: "processing"
            });

            const successfulProcessor = async (): Promise<void> => {
                // Simulates successful processing.
            };

            await processDocumentInBackground(
                document._id.toString(),
                successfulProcessor
            );

            const updatedDocument = await DocumentModel.findById(document._id);

            expect(updatedDocument?.status).toBe("completed");
        });

        // Test 9: Handle processing failure
        it("should mark a document as failed when processing throws", async () => {
            const document = await DocumentModel.create({
                title: "Test Document",
                fileName: "test-document.pdf",
                type: "PDF",
                status: "processing"
            });

            const failingProcessor = async (): Promise<void> => {
                throw new Error("Simulated processing failure");
            };

            // Suppress the expected error log during this test.
            const consoleErrorSpy = vi
                .spyOn(console, "error")
                .mockImplementation(() => { });

            try {
                await processDocumentInBackground(
                    document._id.toString(),
                    failingProcessor
                );

                const updatedDocument = await DocumentModel.findById(document._id);

                expect(updatedDocument?.status).toBe("failed");
            } finally {
                consoleErrorSpy.mockRestore();
            }
        });

        it("should return 202 immediately and complete processing in the background", async () => {
            const document = await DocumentModel.create(validDocument);

            // Create a processor that stays pending until we explicitly resolve it.
            let releaseProcessor: (() => void) | undefined;

            const controlledProcessor = vi.fn(
                () =>
                    new Promise<void>((resolve) => {
                        releaseProcessor = resolve;
                    })
            );

            // Preserve the real scheduler before temporarily spying on it.
            const originalSchedule =
                documentProcessingService.scheduleDocumentProcessing;

            const scheduleSpy = vi
                .spyOn(documentProcessingService, "scheduleDocumentProcessing")
                .mockImplementation((documentId) => {
                    originalSchedule(documentId, controlledProcessor);
                });

            try {
                // Start processing through the actual HTTP endpoint.
                const response = await request(app)
                    .post(`/api/documents/${document._id}/process`);

                // The HTTP request must finish while the processor is still pending.
                expect(response.status).toBe(202);
                expect(response.body.data.status).toBe("processing");
                expect(controlledProcessor).toHaveBeenCalledOnce();

                const pendingDocument = await DocumentModel.findById(document._id);

                expect(pendingDocument?.status).toBe("processing");

                // Allow the background processor to finish.
                releaseProcessor!();

                // Wait for the tracked background task to finish.
                await waitForPendingDocumentProcessing();

                const completedDocument = await DocumentModel.findById(document._id);

                expect(completedDocument?.status).toBe("completed");
            } finally {
                // Ensure the background task cannot remain pending if an assertion fails.
                releaseProcessor?.();

                await waitForPendingDocumentProcessing();

                scheduleSpy.mockRestore();
            }
        });
    });
});
