// ROUTE STATISTIK DASHBOARD  -  Base URL: /api/admin
import { Router } from "express";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { asyncHandler } from "../middleware/error";
import * as c from "../controllers/stats.controller";
import mysql from "mysql2/promise";

const router = Router();
router.use(requireAuth, requireAdmin);

router.get("/stats", asyncHandler(c.summary));
router.get("/stats/monthly", asyncHandler(c.monthly));

// Helper Tanggal & Waktu (WIB + Rentang Bulan)
const WIB = "CONVERT_TZ(%COL%, '+00:00', '+07:00')";

function monthRange(year: number, month: number) {
  const start = `${year}-${String(month).padStart(2, "0")}-01 00:00:00`;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const end = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01 00:00:00`;
  const days = new Date(year, month, 0).getDate();
  return { start, end, days };
}

const PAID = ["menunggu_kedatangan", "selesai"];

async function dailyRevenue(year: number, month: number): Promise<any> {
  const { start, end, days } = monthRange(year, month);
  const t = WIB.replace("%COL%", "created_at");
  
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "asmorobangun"
  });

  const [rows]: any = await connection.execute(
    `SELECT facility_id, DAY(${t}) AS d, SUM(amount) AS total
       FROM bookings
      WHERE status IN (?, ?) AND ${t} >= ? AND ${t} < ?
      GROUP BY facility_id, DAY(${t})`,
    [PAID[0], PAID[1], start, end]
  );
  await connection.end();

  const out = new Map<string, number[]>();
  for (const r of (rows as any[])) {
    const k = String(r.facility_id);
    const arr = out.get(k) || new Array(days).fill(0);
    const idx = Number(r.d) - 1;
    if (idx >= 0 && idx < days) arr[idx] += Number(r.total) || 0;
    out.set(k, arr);
  }
  return out;
}

router.get(
  "/stats/pendapatan",
  asyncHandler(async (req, res) => {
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
    const pad = (n: number) => String(n).padStart(2, "0");
    const { days } = monthRange(year, month);

    const facilityList: any[] = [];
    const [cur, prev] = await Promise.all([
      dailyRevenue(year, month),
      dailyRevenue(prevYear, prevMonth),
    ]);
    const sum = (a?: number[]) => (a ? a.reduce((x, y) => x + y, 0) : 0);

    res.json({
      month: `${year}-${pad(month)}`,
      days,
      dates: Array.from({ length: days }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`),
      categories: facilityList.map((f: any) => {
        const daily = cur.get(String(f.id)) || new Array(days).fill(0);
        return {
          key: `fac:${f.id}`,
          label: f.name || f.title,
          daily,
          total: sum(daily),
          prevTotal: sum(prev.get(String(f.id))),
        };
      }),
    });
  })
);

export default router;