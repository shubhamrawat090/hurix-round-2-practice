import { Router } from "express"
import { createDocumentController, deleteDocumentController, getDocumentsController, updateDocumentController } from "../controllers/document.controller.js"

const router = Router();

router.get('/', getDocumentsController);
router.post('/', createDocumentController);
router.patch("/:id", updateDocumentController);
router.delete("/:id", deleteDocumentController);

export default router;