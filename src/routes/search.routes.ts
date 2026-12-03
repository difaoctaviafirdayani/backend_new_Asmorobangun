// ROUTE PENCARIAN  -  Base URL: /api/search?q=
import { Router } from "express";
import { asyncHandler } from "../middleware/error";
import * as c from "../controllers/search.controller";

const router = Router();

router.get("/", asyncHandler(c.search));

export default router;