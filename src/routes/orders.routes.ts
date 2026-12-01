// ===========================================================================
// REGISTRASI › PESANAN TOPENG (pembeli + admin)
// Base URL: /api/topeng   (path /orders/... dan /admin/orders/...)
// Dipasang SEBELUM katalog topeng supaya "/orders" tidak tertukar dengan "/:id".
// ===========================================================================
import { Router } from "express";
import { validate } from "../middleware/validate";
import { orderCreateSchema, statusSchema, reviewSchema } from "../schemas/registrasi.schema";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { asyncHandler } from "../middleware/error";
import { makeUploader } from "../utils/upload";
import { MAX_REVIEW_IMAGES } from "../config/rules";
import * as c from "../controllers/orders.controller";
import { orderReview as rv } from "../controllers/reviews.controller";

const router = Router();
const uploadProof = makeUploader("payment_proof");
const uploadReviewImage = makeUploader("review", /^\.(jpe?g|png|webp|gif)$/i);

// ----- Pembeli -----
router.post("/:id/order", requireAuth, validate(orderCreateSchema), asyncHandler(c.create)); // buat pesanan (id = id topeng)
router.get("/orders/mine", requireAuth, asyncHandler(c.listMine)); // pesanan saya
router.get("/orders/:orderId", requireAuth, asyncHandler(c.getOne)); // detail pesanan
router.get("/orders/:orderId/qris", requireAuth, asyncHandler(c.getQris)); // QRIS
router.get(
  "/orders/:orderId/transfer",
  requireAuth,
  asyncHandler(c.getTransfer),
); // rekening transfer
router.post(
  "/orders/:orderId/proof",
  requireAuth,
  ...uploadProof.single("proof"),
  asyncHandler(c.uploadProof),
); // bukti bayar
router.post("/orders/:orderId/cancel", requireAuth, asyncHandler(c.cancel)); // batalkan (selama belum diproses)
router.post("/orders/:orderId/cash", requireAuth, asyncHandler(c.payCash)); // (ditutup) topeng hanya QRIS/transfer

// ulasan (sejak pesanan diproses; pemilik boleh edit dan hapus)
router.get("/orders/:orderId/review", requireAuth, asyncHandler(rv.get));
router.post("/orders/:orderId/review", requireAuth, validate(reviewSchema), asyncHandler(rv.create));
router.put("/orders/:orderId/review", requireAuth, validate(reviewSchema), asyncHandler(rv.update));
router.delete("/orders/:orderId/review", requireAuth, asyncHandler(rv.remove));
router.put(
  "/orders/:orderId/review/images",
  requireAuth,
  ...uploadReviewImage.multiple("images", MAX_REVIEW_IMAGES),
  asyncHandler(rv.setImages),
); // maksimal 5 foto
router.post(
  "/orders/:orderId/review/image",
  requireAuth,
  ...uploadReviewImage.single("image"),
  asyncHandler(rv.setImage),
); // (lama) satu foto
router.delete(
  "/orders/:orderId/review/image",
  requireAuth,
  asyncHandler(rv.clearImage),
);

// ----- Admin -----
router.get("/admin/orders", requireAuth, requireAdmin, asyncHandler(c.listAll));
router.patch(
  "/admin/orders/:orderId/status",
  requireAuth,
  requireAdmin,
  validate(statusSchema), asyncHandler(c.updateStatus),
);

export default router;
