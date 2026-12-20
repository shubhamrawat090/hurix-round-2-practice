import express from "express";
import type { ErrorRequestHandler } from "express";
import cors from "cors";
import apiRoutes from "./routes/index.js"

const app = express();

app.use(cors({
    origin: "http://localhost:5173"
}))

app.use(express.json())

app.use('/api', apiRoutes);



const errorHandler: ErrorRequestHandler = (
    err,
    req,
    res,
    next
) => {
    if (err instanceof SyntaxError && "body" in err) {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON request body"
        });
    }

    console.error(err);

    return res.status(500).json({
        success: false,
        message: "Internal server error"
    });
};

// Error handling must come AFTER routes
app.use(errorHandler);

export default app