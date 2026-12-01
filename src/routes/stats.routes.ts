// ROUTE STATISTIK DASHBOARD  -  Base URL: /api/admin
import { Router } from "express";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { asyncHandler } from "../middleware/error";
import * as c from "../controllers/stats.controller";

const router = Router();
router.use(requireAuth, requireAdmin);

router.get("/stats", asyncHandler(c.summary));
router.get("/stats/monthly", asyncHandler(c.monthly));

export default router;