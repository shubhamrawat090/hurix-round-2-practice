import { Router } from "express"
import documentsRoutes from "./documents.routes.js"

const router = Router();

router.use("/documents", documentsRoutes);

// Future Routes: 
// router.use("/user", userRoutes);
// router.use("/auth", authRoutes);

router.get("/health", (req, res) => {
    console.log("In health check")
    res.status(200).json({
        success: true,
        message: "Server is running!"
    })
})

export default router;