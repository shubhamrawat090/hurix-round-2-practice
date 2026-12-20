import express from "express";
import cors from "cors";
import apiRoutes from "./routes/index.js"

const app = express();

app.use(cors({
    origin: "http://localhost:5173"
}))

app.use(express.json())

app.use('/api', apiRoutes);

export default app