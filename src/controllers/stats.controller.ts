// CONTROLLER STATISTIK DASHBOARD (admin)
import type { Request, Response } from "express";
import * as stats from "../models/stats.model";
import { facilities } from "../models/layanan.model";
import { getMemberStats } from "../models/users.model";

interface Cat {
  key: string;
  label: string;
  group: "layanan" | "topeng" | "pengguna" | "komunitas";
  daily: number[];
}

// GET /api/admin/stats
export async function summary(_req: Request, res: Response): Promise<void> {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const [counts, popularFacility, recentRegistrants, members] = await Promise.all([
    stats.getSummary(startOfMonth),
    stats.getPopularFacility(),
    stats.getRecentRegistrants(6),
    getMemberStats(startOfMonth),
  ]);

  res.json({
    ...counts,
    totalUsers: members.total,
    newUsersThisMonth: members.newThisMonth,
    popularFacility,
    recentRegistrants,
  });
}

function monthRange(year: number, month: number) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const ny = month === 12 ? year + 1 : year;
  const nm = month === 12 ? 1 : month + 1;
  return {
    start: `${year}-${pad(month)}-01 00:00:00`,
    end: `${ny}-${pad(nm)}-01 00:00:00`,
    days: new Date(year, month, 0).getDate(),
  };
}

async function buildMonth(year: number, month: number): Promise<Cat[]> {
  const { start, end, days } = monthRange(year, month);
  const zeros = () => new Array(days).fill(0);
  const count = (table: string, col: string, extraWhere = "", groupCol?: string) =>
    stats.dailyCounts(table, col, start, end, days, extraWhere, groupCol);

  const [facilityList, bk, od, us, th, rp, rv] = await Promise.all([
    facilities.list(),
    count("bookings", "created_at", "", "facility_id"),
    count("topeng_orders", "created_at"),
    count("users", "created_at", "AND role <> 'admin'"),
    count("forum_threads", "`date`"),
    count("forum_replies", "`date`"),
    count("reviews", "`date`"),
  ]);

  const cats: Cat[] = [];
  for (const f of facilityList) {
    cats.push({ key: `fac:${f.id}`, label: f.name, group: "layanan", daily: bk.get(String(f.id)) || zeros() });
  }
  cats.push({ key: "topeng", label: "Pesanan Topeng", group: "topeng", daily: od.get("_") || zeros() });
  cats.push({ key: "users", label: "Pengguna Baru", group: "pengguna", daily: us.get("_") || zeros() });
  cats.push({ key: "threads", label: "Diskusi Forum", group: "komunitas", daily: th.get("_") || zeros() });
  cats.push({ key: "replies", label: "Balasan Forum", group: "komunitas", daily: rp.get("_") || zeros() });
  cats.push({ key: "reviews", label: "Ulasan", group: "komunitas", daily: rv.get("_") || zeros() });
  return cats;
}

// GET /api/admin/stats/monthly?month=2026-11
export async function monthly(req: Request, res: Response): Promise<void> {
  const nowWib = new Date(Date.now() + 7 * 3600 * 1000);
  let year = nowWib.getUTCFullYear();
  let month = nowWib.getUTCMonth() + 1;

  const q = String(req.query.month || "");
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(q)) {
    year = Number(q.slice(0, 4));
    month = Number(q.slice(5, 7));
  }
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;

  const [cur, prev] = await Promise.all([buildMonth(year, month), buildMonth(prevYear, prevMonth)]);
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  const prevTotals = new Map(prev.map((c) => [c.key, sum(c.daily)]));

  res.json({
    month: `${year}-${String(month).padStart(2, "0")}`,
    days: monthRange(year, month).days,
    categories: cur.map((c) => ({
      key: c.key,
      label: c.label,
      group: c.group,
      daily: c.daily,
      total: sum(c.daily),
      prevTotal: prevTotals.get(c.key) || 0,
    })),
  });
}