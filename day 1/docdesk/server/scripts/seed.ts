import "dotenv/config";
import process from "node:process";

import mongoose from "mongoose";
import { DocumentModel } from "../src/models/document.model.js";

const mongoUri = process.env.MONGODB_TEST_URI;

// Safety guard: never fall back to MONGODB_URI.
if (!mongoUri) {
    throw new Error(
        "MONGODB_TEST_URI is missing. Seed operation cancelled."
    );
}

// Require the database name to explicitly identify itself as a test DB.
const databaseName = decodeURIComponent(
    new URL(mongoUri).pathname.replace(/^\/+/, "")
);

if (!/(^|[_-])test($|[_-])/i.test(databaseName)) {
    throw new Error(
        `Database "${databaseName}" does not look like a test database. Seed operation cancelled.`
    );
}

const seedData = [
    { title: "January Invoice", fileName: "invoice-january.pdf", type: "PDF", status: "completed" },
    { title: "February Invoice", fileName: "invoice-february.pdf", type: "PDF", status: "processing" },
    { title: "March Invoice", fileName: "invoice-march.pdf", type: "PDF", status: "uploaded" },
    { title: "April Invoice", fileName: "invoice-april.pdf", type: "PDF", status: "failed" },
    { title: "May Invoice", fileName: "invoice-may.pdf", type: "PDF", status: "completed" },

    { title: "Annual Financial Report", fileName: "annual-financial-report.pdf", type: "PDF", status: "completed" },
    { title: "Quarterly Sales Report", fileName: "quarterly-sales-report.pdf", type: "PDF", status: "completed" },
    { title: "Report.v2 - Revised", fileName: "report-v2.pdf", type: "PDF", status: "uploaded" },
    { title: "Report.* - Regex Test", fileName: "regex-test-report.pdf", type: "PDF", status: "failed" },
    { title: "Monthly Performance Report", fileName: "monthly-performance.docx", type: "DOCX", status: "processing" },

    { title: "C++ Migration Plan", fileName: "cpp-migration-plan.pdf", type: "PDF", status: "completed" },
    { title: "C++ Programming Guide", fileName: "cpp-programming-guide.docx", type: "DOCX", status: "uploaded" },
    { title: "JavaScript Fundamentals", fileName: "javascript-fundamentals.pdf", type: "PDF", status: "completed" },
    { title: "TypeScript Handbook", fileName: "typescript-handbook.pdf", type: "PDF", status: "processing" },
    { title: "React Architecture Notes", fileName: "react-architecture.txt", type: "TXT", status: "uploaded" },

    { title: "Employment Contract", fileName: "employment-contract.pdf", type: "PDF", status: "completed" },
    { title: "Vendor Agreement", fileName: "vendor-agreement.docx", type: "DOCX", status: "processing" },
    { title: "NDA - Confidentiality", fileName: "nda-confidentiality.pdf", type: "PDF", status: "uploaded" },
    { title: "Service Agreement", fileName: "service-agreement.pdf", type: "PDF", status: "failed" },
    { title: "Partnership Contract", fileName: "partnership-contract.docx", type: "DOCX", status: "completed" },

    { title: "Meeting Notes - Monday", fileName: "meeting-monday.txt", type: "TXT", status: "uploaded" },
    { title: "Meeting Notes - Tuesday", fileName: "meeting-tuesday.txt", type: "TXT", status: "completed" },
    { title: "Project Kickoff Notes", fileName: "project-kickoff.txt", type: "TXT", status: "processing" },
    { title: "Sprint Retrospective", fileName: "sprint-retrospective.txt", type: "TXT", status: "failed" },
    { title: "Architecture Discussion", fileName: "architecture-discussion.docx", type: "DOCX", status: "completed" },

    { title: "Project Alpha Proposal", fileName: "project-alpha.pdf", type: "PDF", status: "completed" },
    { title: "Project Beta Proposal", fileName: "project-beta.pdf", type: "PDF", status: "processing" },
    { title: "Project Gamma Requirements", fileName: "project-gamma.docx", type: "DOCX", status: "uploaded" },
    { title: "Project Delta Specification", fileName: "project-delta.pdf", type: "PDF", status: "failed" },
    { title: "Project Omega Documentation", fileName: "project-omega.txt", type: "TXT", status: "completed" },

    { title: "Customer Feedback January", fileName: "customer-feedback-jan.pdf", type: "PDF", status: "uploaded" },
    { title: "Customer Feedback February", fileName: "customer-feedback-feb.pdf", type: "PDF", status: "completed" },
    { title: "Customer Feedback March", fileName: "customer-feedback-mar.pdf", type: "PDF", status: "processing" },
    { title: "Product Roadmap 2026", fileName: "product-roadmap-2026.docx", type: "DOCX", status: "completed" },
    { title: "Product Requirements", fileName: "product-requirements.pdf", type: "PDF", status: "failed" },

    { title: "User Research Findings", fileName: "user-research.pdf", type: "PDF", status: "completed" },
    { title: "Security Audit", fileName: "security-audit.pdf", type: "PDF", status: "processing" },
    { title: "Database Migration Guide", fileName: "database-migration.docx", type: "DOCX", status: "uploaded" },
    { title: "Deployment Checklist", fileName: "deployment-checklist.txt", type: "TXT", status: "completed" },
    { title: "API Documentation", fileName: "api-documentation.pdf", type: "PDF", status: "failed" },

    { title: "Expense Statement", fileName: "expense-statement.pdf", type: "PDF", status: "uploaded" },
    { title: "Tax Summary 2026", fileName: "tax-summary-2026.pdf", type: "PDF", status: "completed" }
] as const;

const seedDatabase = async () => {
    try {
        console.log(`Connecting to test database: ${databaseName}`);

        await mongoose.connect(mongoUri);

        console.log("Connected successfully.");

        const deleteResult = await DocumentModel.deleteMany({});

        console.log(
            `Deleted ${deleteResult.deletedCount} existing documents.`
        );

        const documents = seedData.map((document, index) => ({
            ...document,
            createdAt: new Date(
                Date.UTC(2026, 11, 22) - index * 60 * 60 * 1000
            ),
            updatedAt: new Date(
                Date.UTC(2026, 11, 22) - index * 60 * 60 * 1000
            )
        }));

        const inserted = await DocumentModel.insertMany(documents);

        console.log(`Successfully inserted ${inserted.length} documents.`);
        console.log("Seed operation completed.");
    } catch (error) {
        console.error("Seed operation failed:", error);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
        console.log("MongoDB connection closed.");
    }
};

await seedDatabase();
