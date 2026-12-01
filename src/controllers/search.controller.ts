// CONTROLLER PENCARIAN
import type { Request, Response } from "express";
import { facilities, topeng } from "../models/layanan.model";
import { threads } from "../models/forum.model";
import { articles } from "../models/content.model";

const PER_GROUP = 10;

// GET /api/search?q=
export async function search(req: Request, res: Response): Promise<void> {
  const term = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
  if (!term) {
    res.json({ articles: [], facilities: [], topeng: [], forum: [] });
    return;
  }
  const [artRes, facRes, topRes, threadList] = await Promise.all([
    articles.query({ search: term, searchCols: ["title", "excerpt", "category"], limit: PER_GROUP }),
    facilities.query({ search: term, searchFields: ["name", "category", "shortDesc"], limit: PER_GROUP }),
    topeng.query({ search: term, searchFields: ["name", "character"], limit: PER_GROUP }),
    threads.listSummary({ q: term }),
  ]);

  res.json({
    articles: artRes.items.map((a) => ({ id: a.id, slug: a.slug, title: a.title, type: "Artikel", image: a.image })),
    facilities: facRes.items.map((f) => ({ id: f.id, title: f.name, type: "Fasilitas", image: f.image })),
    topeng: topRes.items.map((t) => ({ id: t.id, title: t.name, type: "Topeng", image: t.image })),
    forum: threadList.slice(0, PER_GROUP).map((t) => ({ id: t.id, title: t.title, type: "Forum" })),
  });
}