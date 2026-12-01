import type { Request, Response } from "express";
import { facilities, reviews } from "../models/layanan.model";
import { httpError } from "../middleware/error";
import { omit } from "../utils/helpers";
import { parseDays } from "../config/rules";
import type { AuthedRequest } from "../types/auth";
import { nanoid } from "nanoid";
import { slugify } from "./common";

type Summary = Record<string, { count: number; avg: number | null }>;

function withRating(
  facility: Record<string, any>,
  summary: Summary,
): Record<string, any> {
  const s = summary[facility.id];
  return {
    ...facility,
    reviewCount: s ? s.count : 0,
    avgRating: s ? s.avg : null,
  };
}

export async function list(_req: Request, res: Response): Promise<void> {
  const [items, summary] = await Promise.all([
    facilities.list(),
    reviews.summary(),
  ]);
  res.json({ facilities: items.map((f) => withRating(f, summary)) });
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const facility = await facilities.findById(req.params.id);
  if (!facility) throw httpError(404, "Fasilitas tidak ditemukan.");
  const [items, summary] = await Promise.all([
    reviews.listByFacility(facility.id),
    reviews.summary(),
  ]);
  res.json({ facility: withRating(facility, summary), reviews: items });
}

// PATCH /api/facilities/:id  (admin)
export async function update(req: Request, res: Response): Promise<void> {
  if (!(await facilities.findById(req.params.id)))
    throw httpError(404, "Fasilitas tidak ditemukan.");
  // field hitungan (reviewCount/avgRating) tidak ikut disimpan
  const body = omit(req.body, ["id", "reviewCount", "avgRating"]);
  if (body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isInteger(price) || price <= 0)
      throw httpError(
        400,
        "Harga harus berupa angka bulat lebih dari 0 (semua layanan berbayar).",
      );
    body.price = price;
  }
  if (body.availableDays !== undefined) {
    const raw = body.availableDays;
    if (raw !== null && !Array.isArray(raw))
      throw httpError(400, "Hari buka harus berupa daftar angka 1 sampai 7.");
    if (
      Array.isArray(raw) &&
      raw.some(
        (d: unknown) =>
          !Number.isInteger(Number(d)) || Number(d) < 1 || Number(d) > 7,
      )
    ) {
      throw httpError(
        400,
        "Hari buka harus berupa angka 1 (Senin) sampai 7 (Minggu).",
      );
    }
    body.availableDays = parseDays(raw);
  }
  await facilities.patch(req.params.id, body);
  res.json({ message: "Fasilitas diperbarui." });
}

// DELETE /api/facilities/:facilityId/reviews/:reviewId  (admin, untuk moderasi; pemilik mengelola ulasannya lewat /api/bookings/:id/review)
export async function removeReview(req: Request, res: Response): Promise<void> {
  const { facilityId, reviewId } = req.params;
  const review = await reviews.findById(reviewId);
  if (!review || review.facilityId !== facilityId)
    throw httpError(404, "Ulasan tidak ditemukan.");
  await reviews.remove(reviewId);
  res.json({ message: "Ulasan dihapus." });
}

// POST /api/facilities  (admin)
export async function create(req: Request, res: Response): Promise<void> {
  const b = omit(req.body, ["id", "reviewCount", "avgRating"]);
  const name = String(b.name).trim();
  const price = Number(b.price);
  let id = slugify(name).slice(0, 50);
  if (await facilities.findById(id)) id = id + "-" + nanoid(4).toLowerCase();

  const item: Record<string, any> = {
    id,
    name,
    category: b.category || "Umum",
    shortDesc: b.shortDesc || "",
    longDesc: b.longDesc || "",
    image: b.image || null,
    priceInfo: b.priceInfo || "Rp " + price.toLocaleString("id-ID"),
    bookingType: b.bookingType || "reguler",
    requiresLogin: b.requiresLogin === undefined ? true : !!b.requiresLogin,
    price,
  };
  if (b.availableDays !== undefined && b.availableDays !== null) {
    const raw = b.availableDays;
    if (!Array.isArray(raw) || raw.some((d: unknown) => !Number.isInteger(Number(d)) || Number(d) < 1 || Number(d) > 7))
      throw httpError(400, "Hari buka harus berupa angka 1 (Senin) sampai 7 (Minggu).");
    item.availableDays = parseDays(raw);
  }
  await facilities.insert(item);
  res.status(201).json({ facility: await facilities.findById(id), message: "Layanan ditambahkan." });
}
