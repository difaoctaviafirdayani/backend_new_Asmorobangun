// ===========================================================================
// AUTH — daftar, login, logout, lupa password, ganti password, profil, foto profil
// Base URL: /api/auth
// ===========================================================================
import { Router } from "express";
import { validate } from "../middleware/validate";
import { registerSchema, loginSchema, resetPasswordSchema, changePasswordSchema } from "../schemas/auth.schema";
import { requireAuth } from "../middleware/auth";
import { asyncHandler } from "../middleware/error";
import * as c from "../controllers/auth.controller";

const router = Router();

router.get("/password-policy", c.passwordPolicy);                       // aturan password (untuk ditampilkan di form)
router.post("/register", validate(registerSchema), asyncHandler(c.register));                     // daftar akun baru
router.post("/login", validate(loginSchema), asyncHandler(c.login));                           // masuk
router.post("/logout", requireAuth, asyncHandler(c.logout));            // keluar
router.post("/reset-password", validate(resetPasswordSchema), asyncHandler(c.resetPassword));          // LUPA PASSWORD (email + no HP -> password baru)
router.post("/change-password", requireAuth, validate(changePasswordSchema), asyncHandler(c.changePassword)); // ganti password saat sudah login
router.get("/me", requireAuth, asyncHandler(c.me));                     // data akun yang sedang login
router.post("/me/avatar", requireAuth, c.uploadAvatar, asyncHandler(c.saveAvatar)); // ganti foto profil
router.delete("/me/avatar", requireAuth, asyncHandler(c.removeAvatar)); // hapus foto profil

export default router;