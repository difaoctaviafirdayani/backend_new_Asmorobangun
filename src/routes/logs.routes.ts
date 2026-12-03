// ROUTE CATATAN ERROR  -  Base URL: /api/logs
import { Router } from "express";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { asyncHandler } from "../middleware/error";
import * as c from "../controllers/logs.controller";

const router = Router();

router.post("/", asyncHandler(c.create));
router.get("/", requireAuth, requireAdmin, asyncHandler(c.list));
router.post("/read", requireAuth, requireAdmin, asyncHandler(c.markAllRead));
router.delete("/", requireAuth, requireAdmin, asyncHandler(c.clear));

export default router;