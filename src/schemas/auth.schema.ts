// Skema validasi AKUN. looseObject: field tambahan tetap diteruskan.
import { z } from "zod";

const wajib = (label: string) => z.string().min(1, `${label} wajib diisi.`);
const phone = z.union([z.string(), z.number()], { error: "Nomor HP wajib diisi." });

export const registerSchema = z.looseObject({
  name: z.string().nullish(),
  username: z.string().nullish(),
  email: wajib("Email"),
  password: wajib("Password"),
  phone,
});

export const loginSchema = z.looseObject({
  email: wajib("Email"),
  password: wajib("Password"),
});

export const resetPasswordSchema = z.looseObject({
  email: wajib("Email"),
  phone,
  newPassword: wajib("Password baru"),
  confirmPassword: z.string().optional(),
});

export const changePasswordSchema = z.looseObject({
  currentPassword: wajib("Password lama"),
  newPassword: wajib("Password baru"),
  confirmPassword: z.string().optional(),
});