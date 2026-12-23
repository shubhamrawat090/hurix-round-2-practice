
import { Router } from "express";

import {
    createDocumentController,
    deleteDocumentController,
    getDocumentByIdController,
    getDocumentsController,
    processDocumentController,
    updateDocumentController
} from "../controllers/document.controller.js";

import validateObjectId from "../middlewares/validateObjectId.middleware.js";

const router = Router();

router.get("/", getDocumentsController);
router.post("/", createDocumentController);

router.get("/:id", validateObjectId, getDocumentByIdController);
router.patch("/:id", validateObjectId, updateDocumentController);
router.delete("/:id", validateObjectId, deleteDocumentController);

router.post("/:id/process", validateObjectId, processDocumentController);

export default router;
