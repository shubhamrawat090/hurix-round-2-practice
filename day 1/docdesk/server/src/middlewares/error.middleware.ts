
import type { ErrorRequestHandler } from "express";

const errorMiddleware: ErrorRequestHandler = (
    err,
    req,
    res,
    next
) => {
    // Handle malformed JSON
    if (err instanceof SyntaxError && "body" in err) {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON request body"
        });
    }

    console.error("Unhandled server error:", err);

    return res.status(500).json({
        success: false,
        message: "Internal server error"
    });
};

export default errorMiddleware;
