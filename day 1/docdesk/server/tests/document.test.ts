
import "dotenv/config";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import mongoose from "mongoose";

import app from "../src/app.js";
import { DocumentModel } from "../src/models/document.model.js";

const TEST_DB_URI = process.env.MONGODB_TEST_URI;

if (!TEST_DB_URI) {
    throw new Error("MONGODB_TEST_URI is not defined in .env");
}

const validDocument = {
    title: "Test Document",
    fileName: "test-document.pdf",
    type: "PDF" as const
};

// Connect to the test database before running tests
beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
});

// Clear test documents before every test
beforeEach(async () => {
    await DocumentModel.deleteMany({});
});

// Clean up and disconnect after all tests
afterAll(async () => {
    await DocumentModel.deleteMany({});
    await mongoose.disconnect();
});

describe("Document API - CRUD Operations", () => {

    // GET /api/documents
    describe("GET /api/documents", () => {

        it("should return 200 and an empty array when no documents exist", async () => {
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
    });

    // POST /api/documents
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

            // Verify that the document was actually saved in MongoDB
            const savedDocument = await DocumentModel.findById(
                response.body.data.id
            );

            expect(savedDocument).not.toBeNull();
        });

        it("should return 400 when required document data is missing", async () => {
            const response = await request(app)
                .post("/api/documents")
                .send({
                    title: "Missing fields"
                });

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });
    });

    // PATCH /api/documents/:id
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
            expect(response.body.data.id).toBe(document._id.toString());
            expect(response.body.data.status).toBe("completed");
        });

        it("should return 400 for an invalid MongoDB ID", async () => {
            const response = await request(app)
                .patch("/api/documents/invalid-id")
                .send({
                    status: "completed"
                });

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });

        it("should return 404 when the document does not exist", async () => {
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
                    status: "not-a-valid-status"
                });

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });
    });

    // DELETE /api/documents/:id
    describe("DELETE /api/documents/:id", () => {

        it("should delete a document and return 200", async () => {
            const document = await DocumentModel.create(validDocument);

            const response = await request(app)
                .delete(`/api/documents/${document._id}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.id).toBe(document._id.toString());

            // Verify that the document was actually deleted
            const deletedDocument = await DocumentModel.findById(document._id);

            expect(deletedDocument).toBeNull();
        });

        it("should return 400 for an invalid MongoDB ID", async () => {
            const response = await request(app)
                .delete("/api/documents/invalid-id");

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });

        it("should return 404 when the document does not exist", async () => {
            const nonExistentId = new mongoose.Types.ObjectId().toString();

            const response = await request(app)
                .delete(`/api/documents/${nonExistentId}`);

            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
        });
    });
});
