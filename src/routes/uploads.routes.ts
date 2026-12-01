// ROUTE UPLOAD GAMBAR  -  Base URL: /api/uploads
import { Router } from "express";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { makeUploader } from "../utils/upload";
import * as c from "../controllers/uploads.controller";

const router = Router();
const uploader = makeUploader("site_images");

router.use(requireAuth, requireAdmin);

router.post("/image", ...uploader.single("image"), c.uploadImage);

export default router;