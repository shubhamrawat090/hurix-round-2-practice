
import mongoose from "mongoose";
import type { RequestHandler } from "express";

const validateObjectId: RequestHandler<{ id: string }> = (
    req,
    res,
    next
) => {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid document ID"
        });
    }

    next();
};

export default validateObjectId;
