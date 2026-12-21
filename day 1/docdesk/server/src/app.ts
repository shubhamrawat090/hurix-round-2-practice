import express from "express";
import cors from "cors";
import apiRoutes from "./routes/index.js"
import errorMiddleware from "./middlewares/error.middleware.js";

const app = express();

app.use(cors({
    origin: "http://localhost:5173"
}))

app.use(express.json())

// API routes
app.use('/api', apiRoutes);

// Error middleware must be registered AFTER routes
app.use(errorMiddleware);

export default app