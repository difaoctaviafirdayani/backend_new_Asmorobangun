// CONTROLLER UPLOAD GAMBAR (admin)
import type { Request, Response } from "express";
import { uploadedUrl } from "../utils/upload";

// POST /api/uploads/image   (field form-data: image)
export function uploadImage(req: Request, res: Response): void {
  if (!req.file) {
    res.status(400).json({ error: "File gambar wajib diunggah." });
    return;
  }
  res.status(201).json({
    item: { name: req.file.originalname, url: uploadedUrl(req.file, "site_images") },
  });
}