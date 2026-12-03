// Skema validasi FORUM
import { z } from "zod";

const teks = (label: string, max: number) =>
  z.string().trim().min(1, `${label} wajib diisi.`).max(max, `${label} terlalu panjang.`);

export const threadCreateSchema = z.looseObject({
  title: teks("Judul", 255),
  content: teks("Isi diskusi", 10000),
  category: z.string().nullish(),
});

export const threadUpdateSchema = z.looseObject({
  title: teks("Judul", 255).optional(),
  content: teks("Isi diskusi", 10000).optional(),
  category: z.string().optional(),
});

export const replySchema = z.looseObject({
  content: teks("Balasan", 10000),
});