// ===========================================================================
// APP CONFIG — pengaturan aplikasi. Semua pembacaan file .env ada di sini (satu pintu).
// ===========================================================================
import dotenv from "dotenv";
import fs from "fs";
import path from "path";

// Pilih file env otomatis: production -> .env.production, selain itu -> .env.development.
// Di Vercel/Docker variabel sudah disuntik dari luar, dan dotenv tidak menimpa yang sudah ada.
const ENV_FILE =
  process.env.ENV_FILE ||
  (process.env.APP_ENV === "production" || process.env.NODE_ENV === "production"
    ? ".env.production"
    : ".env.development");
const envPath = path.resolve(process.cwd(), ENV_FILE);
if (fs.existsSync(envPath)) dotenv.config({ path: envPath });

// Bersihkan nilai .env dari spasi, tanda kutip, dan karakter \r (sering muncul di Windows).
const clean = (v: string | undefined): string => (v ?? "").replace(/\r/g, "").trim().replace(/^["']+|["']+$/g, "").trim();

const DEFAULT_SECRET = "asmorobangun-dev-secret-change-me";

export const NODE_ENV: string = process.env.NODE_ENV || "development";
// Environment aplikasi: development (laptop), staging (branch developer), production (branch main).
// Di Vercel, NODE_ENV selalu "production" (termasuk preview), jadi staging WAJIB diisi APP_ENV=staging.
export type AppEnv = "development" | "staging" | "production";
const rawAppEnv = (process.env.APP_ENV || (NODE_ENV === "production" ? "production" : "development")).trim().toLowerCase();
export const APP_ENV: AppEnv = rawAppEnv === "production" || rawAppEnv === "staging" ? rawAppEnv : "development";
export const IS_DEV_ENV: boolean = APP_ENV === "development";

// Pagar untuk skrip data contoh (mis. 500 data): panggil di baris pertama skripnya.
export function assertDevOnly(what: string): void {
  if (!IS_DEV_ENV) {
    console.error(`DIBATALKAN: ${what} hanya boleh jalan di APP_ENV=development (sekarang: ${APP_ENV}).`);
    process.exit(1);
  }
}
// Secret dianggap LEMAH kalau kosong, bawaan, terlalu pendek, atau masih placeholder "ISI_...".
const rawSecret = process.env.JWT_SECRET || "";
const JWT_IS_WEAK = !rawSecret || rawSecret === DEFAULT_SECRET || rawSecret.length < 32 || /^ISI_/i.test(rawSecret);
if (JWT_IS_WEAK && NODE_ENV === "production") {
  // Di produksi server SENGAJA tidak mau jalan kalau secret lemah (token bisa dipalsukan).
  throw new Error("JWT_SECRET belum aman. Isi dengan teks acak minimal 32 karakter di .env / Environment Variables.");
}

export const PORT: number = Number(process.env.PORT) || 4000;
// 0.0.0.0 = bisa diakses dari HP / emulator Flutter dalam jaringan yang sama
export const HOST: string = process.env.HOST || "0.0.0.0";

export const JWT_SECRET: string = process.env.JWT_SECRET || DEFAULT_SECRET;
export const JWT_IS_DEFAULT: boolean = JWT_IS_WEAK;
export const JWT_EXPIRES_IN = "7d";

// Koneksi MySQL
export const DB = {
  HOST: clean(process.env.DB_HOST) || "localhost",
  PORT: Number(clean(process.env.DB_PORT)) || 3306,
  USER: clean(process.env.DB_USER) || "root",
  PASSWORD: clean(process.env.DB_PASSWORD),
  NAME: clean(process.env.DB_NAME) || "asmorobangun",
  SSL: clean(process.env.DB_SSL).toLowerCase() === "true", // true kalau penyedia database mewajibkan SSL
};

// Kosong = semua origin boleh (cocok untuk development).
// Contoh produksi: CORS_ORIGINS=http://localhost:3000,https://situs-kamu.com
export const CORS_ORIGINS: string[] = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// Alamat publik backend (dipakai kalau gambar diminta dalam bentuk URL lengkap).
export const PUBLIC_URL: string = (process.env.PUBLIC_URL || "").replace(/\/$/, "");
// true = SEMUA respons selalu berisi URL gambar lengkap (http://...)
export const ABSOLUTE_URLS: boolean = process.env.ABSOLUTE_URLS === "true";

// ---------------------------------------------------------------------------
// AI — pilih SATU penyedia lewat AI_PROVIDER: "gemini" atau "groq".
// Alamat (URL) API sudah diatur otomatis di llm.service.ts, tidak perlu diisi di .env.
// Kalau AI_PROVIDER kosong, dipilih otomatis dari API key yang terisi (Groq dulu, lalu Gemini).
// ---------------------------------------------------------------------------
export type AiProvider = "gemini" | "groq";

export const GEMINI_API_KEY: string = clean(process.env.GEMINI_API_KEY);
export const GEMINI_MODEL: string = clean(process.env.GEMINI_MODEL) || "gemini-3.5-flash-lite";
export const GROQ_API_KEY: string = clean(process.env.GROQ_API_KEY);
export const GROQ_MODEL: string = clean(process.env.GROQ_MODEL) || "openai/gpt-oss-120b";
const requestedProvider = clean(process.env.AI_PROVIDER).toLowerCase();
export const AI_PROVIDER: AiProvider =
  requestedProvider === "gemini" || requestedProvider === "groq"
    ? requestedProvider
    : GROQ_API_KEY
      ? "groq"
      : GEMINI_API_KEY
        ? "gemini"
        : "groq";

if (requestedProvider && requestedProvider !== "gemini" && requestedProvider !== "groq") {
  console.warn(`⚠️  AI_PROVIDER="${requestedProvider}" tidak dikenal. Isi dengan "gemini" atau "groq". Dipakai: ${AI_PROVIDER}.`);
}

// Cloud storage (Cloudinary). Kalau ketiganya diisi, foto & file upload dikirim ke cloud, bukan MySQL.
export const CLOUDINARY = {
  CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || "",
  API_KEY: process.env.CLOUDINARY_API_KEY || "",
  API_SECRET: process.env.CLOUDINARY_API_SECRET || "",
};

// Push notification (Firebase). Isi JSON service account (boleh base64). Kosong = push dimatikan.
export const FIREBASE_SERVICE_ACCOUNT: string = process.env.FIREBASE_SERVICE_ACCOUNT || "";

// Ringkasan konfigurasi untuk log saat server mulai (tanpa menampilkan password / key).
export function configSummary(): string[] {
  const envFileState = fs.existsSync(envPath) ? "ditemukan" : "TIDAK ADA";
  const ai =
    AI_PROVIDER === "groq"
      ? `groq (${GROQ_MODEL}) key ${GROQ_API_KEY ? `terisi, panjang ${GROQ_API_KEY.length}` : "KOSONG"}`
      : `gemini (${GEMINI_MODEL}) key ${GEMINI_API_KEY ? `terisi, panjang ${GEMINI_API_KEY.length}` : "KOSONG"}`;
  const lines = [
    `File env : ${ENV_FILE} (${envFileState}) | APP_ENV=${APP_ENV}`,
    `Database : ${DB.USER}@${DB.HOST}:${DB.PORT}/${DB.NAME} (user panjang ${DB.USER.length}, password panjang ${DB.PASSWORD.length}, SSL ${DB.SSL})`,
    `AI       : ${ai}`,
  ];
  const isLocalHost = DB.HOST === "127.0.0.1" || DB.HOST === "localhost";
  if (isLocalHost && DB.USER.includes(".")) {
    lines.push("PERINGATAN: DB_HOST lokal tetapi DB_USER berbentuk user TiDB (ada titik). MySQL lokal pasti menolaknya. Ganti DB_USER=root dan DB_PASSWORD sesuai MySQL laptop.");
  }
  return lines;
}