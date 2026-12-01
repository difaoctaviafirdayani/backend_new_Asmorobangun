// Skema validasi BOOKING, PESANAN TOPENG, dan ULASAN
import { z } from "zod";

const opsional = z.string().nullish();
const angkaAtauTeks = (pesan: string) => z.union([z.number(), z.string()], { error: pesan });

export const bookingCreateSchema = z.looseObject({
  facilityId: z.string().min(1, "Fasilitas wajib dipilih."),
  date: opsional,
  notes: z.string().max(2000, "Catatan maksimal 2000 karakter.").nullish(),
  paymentMethod: opsional,
  eventType: opsional,
  location: opsional,
  guestCount: angkaAtauTeks("Jumlah peserta tidak valid.").nullish(),
});

export const orderCreateSchema = z.looseObject({
  qty: angkaAtauTeks("Jumlah pesanan tidak valid.").nullish(),
  paymentMethod: opsional,
  buyerPhone: angkaAtauTeks("Nomor HP tidak valid.").nullish(),
});

export const statusSchema = z.looseObject({
  status: z.string().min(1, "Status wajib diisi."),
});

export const reviewSchema = z.looseObject({
  rating: angkaAtauTeks("Pilih rating 1 sampai 5 bintang."),
  comment: z.string().trim().min(3, "Komentar minimal 3 karakter.").max(500, "Komentar maksimal 500 karakter."),
});