// Skema validasi TAMBAH LAYANAN (admin)
import { z } from "zod";

const boolish = z.union([z.boolean(), z.enum(["true", "false"]).transform((v) => v === "true")]);
const opsional = z.string().nullish();

export const facilityCreateSchema = z.looseObject({
  name: z.string().trim().min(1, "Nama layanan wajib diisi.").max(255, "Nama layanan maksimal 255 karakter."),
  category: z.string().trim().max(100, "Kategori maksimal 100 karakter.").nullish(),
  shortDesc: opsional,
  longDesc: opsional,
  image: z.string().trim().max(255, "Alamat gambar terlalu panjang.").nullish(),
  priceInfo: opsional,
  bookingType: z.enum(["reguler", "event", "wisata"], { error: "Tipe booking harus reguler, event, atau wisata." }).nullish(),
  requiresLogin: boolish.optional(),
  price: z.coerce.number({ error: "Harga wajib berupa angka." }).int("Harga harus bilangan bulat.").positive("Harga harus lebih dari 0."),
  availableDays: z.array(z.union([z.number(), z.string()])).nullish(),
});