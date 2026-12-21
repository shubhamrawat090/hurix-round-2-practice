import { InferSchemaType, Schema, model } from "mongoose";

const documentSchema = new Schema(
    {
        title: { type: String, required: true, trim: true },
        fileName: { type: String, required: true, trim: true },
        type: {
            type: String,
            enum: ["PDF", "DOCX", "TXT"],
            required: true
        },
        status: {
            type: String,
            enum: ["uploaded", "processing", "completed", "failed"],
            default: "uploaded",
            required: true
        }
    },
    { timestamps: true }
);

export type IDocument = InferSchemaType<typeof documentSchema>;

export const DocumentModel = model<IDocument>("Document", documentSchema);