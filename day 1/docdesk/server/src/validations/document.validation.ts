
import { z } from "zod";

export const createDocumentSchema = z.object({
    title: z.string().trim().min(1, "Title is required"),
    fileName: z.string().trim().min(1, "File name is required"),
    type: z.enum(["PDF", "DOCX", "TXT"])
}).strict();

export const updateDocumentSchema = z.object({
    title: z.string().trim().min(1, "Title is required").optional(),
    fileName: z.string().trim().min(1, "File name is required").optional(),
    type: z.enum(["PDF", "DOCX", "TXT"]).optional(),
    status: z.enum([
        "uploaded",
        "processing",
        "completed",
        "failed"
    ]).optional()
})
.strict()
.refine(
    (data) => Object.keys(data).length > 0,
    {
        message: "At least one valid field is required"
    }
);

// Infer input type directly from Zod
export type CreateDocumentRequest = z.infer<typeof createDocumentSchema>;

export const getDocumentsQuerySchema = z.object({
    search: z.string()
        .trim()
        .max(100, "Search query cannot exceed 100 characters")
        .optional()
        .transform(value => value || undefined),

    status: z.enum([
        "uploaded",
        "processing",
        "completed",
        "failed"
    ]).optional(),

    page: z.coerce.number()
        .int("Page must be an integer")
        .positive("Page must be greater than 0")
        .default(1),

    limit: z.coerce.number()
        .int("Limit must be an integer")
        .min(1, "Limit must be at least 1")
        .max(100, "Limit cannot exceed 100")
        .default(10)
});

// Infer the validated query type directly from Zod
export type GetDocumentsQuery = z.infer<
    typeof getDocumentsQuerySchema
>;