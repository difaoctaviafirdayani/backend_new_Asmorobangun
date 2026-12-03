// CONTROLLER CATATAN ERROR
import type { Request, Response } from "express";
import { createLimiter } from "../middleware/rateLimit";
import * as logs from "../models/errorlog.model";

const limiter = createLimiter({ windowMs: 60 * 1000, max: 30 }); // maks 30 laporan / menit / IP

// POST /api/logs  (terbuka, dibatasi laju)
export async function create(req: Request, res: Response): Promise<void> {
  const key = req.ip || "unknown";
  if (limiter.blockedFor(key)) {
    res.status(429).json({ error: "Terlalu banyak laporan." });
    return;
  }
  limiter.fail(key);

  const { source, message, path, status, detail } = req.body || {};
  if (!message || typeof message !== "string") {
    res.status(400).json({ error: "message wajib diisi." });
    return;
  }
  // Dari luar hanya boleh "admin" atau "user"; "backend" hanya dicatat server sendiri.
  const src = source === "admin" ? "admin" : "user";
  await logs.add({ source: src, message, path, status, detail });
  res.status(201).json({ ok: true });
}

// GET /api/logs  (admin)
export async function list(_req: Request, res: Response): Promise<void> {
  res.json(await logs.list(50));
}

// POST /api/logs/read  (admin)
export async function markAllRead(_req: Request, res: Response): Promise<void> {
  await logs.markAllRead();
  res.json({ message: "Semua notifikasi ditandai sudah dibaca." });
}

// DELETE /api/logs  (admin)
export async function clear(_req: Request, res: Response): Promise<void> {
  await logs.clear();
  res.json({ message: "Semua notifikasi dihapus." });
}