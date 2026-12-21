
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
