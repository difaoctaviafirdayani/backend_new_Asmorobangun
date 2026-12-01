// Skema validasi PENGUMUMAN
import { z } from "zod";

const teks = (label: string, max: number) =>
  z.string().trim().min(1, `${label} wajib diisi.`).max(max, `${label} terlalu panjang.`);
const opsional = z.string().nullish();

export const announcementCreateSchema = z.looseObject({
  title: teks("Judul", 255),
  body: teks("Isi pengumuman", 20000),
  type: opsional,
  color: opsional,
  image: opsional,
});

export const announcementUpdateSchema = announcementCreateSchema.partial();