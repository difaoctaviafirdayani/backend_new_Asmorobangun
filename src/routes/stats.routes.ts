// ROUTE STATISTIK DASHBOARD  -  Base URL: /api/admin
import { Router } from "express";
import { requireAuth, requireAdmin } from "../middleware/auth";
import { asyncHandler } from "../middleware/error";
import * as c from "../controllers/stats.controller";
import { getPool } from "../database/mysql";
import { facilities } from "../models/layanan.model";

const router = Router();
router.use(requireAuth, requireAdmin);

router.get("/stats", asyncHandler(c.summary));
router.get("/stats/monthly", asyncHandler(c.monthly));

// Helper rentang bulan
function monthRange(year: number, month: number) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return {
    start: `${year}-${pad(month)}-01 00:00:00`,
    end: `${nextYear}-${pad(nextMonth)}-01 00:00:00`,
    days: new Date(year, month, 0).getDate(),
  };
}

// Status booking yang dihitung sebagai pendapatan
const PAID = ["menunggu_kedatangan", "selesai"];

const TOPENG_TABLE = "topeng_orders";
// Status pesanan topeng yang dihitung sebagai pendapatan
const TOPENG_PAID = ["diproses", "dikirim", "selesai"];

// Pendapatan per layanan per hari. Waktu di DB = UTC, digeser +7 jam (WIB).
async function dailyRevenue(year: number, month: number): Promise<Map<string, number[]>> {
  const { start, end, days } = monthRange(year, month);
  const t = "DATE_ADD(created_at, INTERVAL 7 HOUR)"; 

  const [rows] = await getPool().query(
    `SELECT facility_id, DAY(${t}) AS d, SUM(amount) AS total
       FROM bookings
      WHERE status IN (?, ?) AND ${t} >= ? AND ${t} < ?
      GROUP BY facility_id, DAY(${t})`,
    [PAID[0], PAID[1], start, end],
  );

  const out = new Map<string, number[]>();
  for (const r of rows as any[]) {
    const k = String(r.facility_id);
    const arr = out.get(k) || new Array(days).fill(0);
    const idx = Number(r.d) - 1;
    if (idx >= 0 && idx < days) arr[idx] += Number(r.total) || 0;
    out.set(k, arr);
  }
  return out;
}

// Pendapatan topeng per hari (WIB)
async function topengDailyRevenue(year: number, month: number): Promise<number[]> {
  const { start, end, days } = monthRange(year, month);
  const t = "DATE_ADD(created_at, INTERVAL 7 HOUR)";

  const [rows] = await getPool().query(
    `SELECT DAY(${t}) AS d, SUM(total) AS total
       FROM ${TOPENG_TABLE}
      WHERE status IN (?, ?, ?) AND ${t} >= ? AND ${t} < ?
      GROUP BY DAY(${t})`,
    [TOPENG_PAID[0], TOPENG_PAID[1], TOPENG_PAID[2], start, end],
  );

  const arr: number[] = new Array(days).fill(0);
  for (const r of rows as any[]) {
    const idx = Number(r.d) - 1;
    if (idx >= 0 && idx < days) arr[idx] += Number(r.total) || 0;
  }
  return arr;
}

// GET /api/admin/stats/pendapatan?month=2026-12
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

    const [facilityList, cur, prev, topengCur, topengPrev] = await Promise.all([
      facilities.list(),
      dailyRevenue(year, month),
      dailyRevenue(prevYear, prevMonth),
      topengDailyRevenue(year, month),
      topengDailyRevenue(prevYear, prevMonth),
    ]);
    const sum = (a?: number[]) => (a ? a.reduce((x, y) => x + y, 0) : 0);

    res.json({
      month: `${year}-${pad(month)}`,
      days,
      dates: Array.from({ length: days }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`),
      categories: [
        ...facilityList.map((f: any) => {
          const daily = cur.get(String(f.id)) || new Array(days).fill(0);
          return {
            key: `fac:${f.id}`,
            label: f.name,
            daily,
            total: sum(daily),
            prevTotal: sum(prev.get(String(f.id))),
          };
        }),
        {
          key: "topeng",
          label: "Pesanan Topeng",
          group: "topeng",
          daily: topengCur,
          total: sum(topengCur),
          prevTotal: sum(topengPrev),
        },
      ],
    });
  }),
);

export default router;