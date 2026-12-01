// MODEL STATISTIK - semua hitungan dikerjakan oleh SQL (bukan mengambil seluruh data).
import { getPool } from "../database/mysql";
import { toIso } from "../database/table";

type Row = Record<string, any>;

export async function getSummary(startOfMonth: Date) {
  const [[row]] = await getPool().query(
    `SELECT
       (SELECT COUNT(*) FROM bookings) AS bookings,
       (SELECT COUNT(*) FROM topeng_orders) AS orders,
       (SELECT COUNT(*) FROM bookings WHERE created_at >= ?) AS bookings_month,
       (SELECT COUNT(*) FROM topeng_orders WHERE created_at >= ?) AS orders_month,
       (SELECT COUNT(*) FROM forum_threads WHERE \`date\` >= ?) AS threads_month,
       (SELECT COUNT(*) FROM bookings WHERE status = 'menunggu_verifikasi') AS pending_bookings,
       (SELECT COUNT(*) FROM topeng_orders WHERE status = 'menunggu_verifikasi') AS pending_orders`,
    [startOfMonth, startOfMonth, startOfMonth],
  );
  return {
    totalPendaftar: Number(row.bookings) + Number(row.orders),
    bookingsThisMonth: Number(row.bookings_month),
    ordersThisMonth: Number(row.orders_month),
    forumThreadsThisMonth: Number(row.threads_month),
    pendingReview: Number(row.pending_bookings) + Number(row.pending_orders),
  };
}

// Fasilitas yang paling banyak dibooking
export async function getPopularFacility(): Promise<string> {
  const [rows] = await getPool().query(
    `SELECT f.name
       FROM bookings b
       JOIN facilities f ON f.id = b.facility_id
      GROUP BY f.id, f.name
      ORDER BY COUNT(*) DESC, MAX(b.created_at) DESC
      LIMIT 1`,
  );
  return (rows as Row[])[0]?.name || "-";
}

export async function getRecentRegistrants(limit = 6) {
  const [rows] = await getPool().query(
    `SELECT user_name, user_email, facility_name, created_at, status
       FROM bookings
      ORDER BY created_at DESC
      LIMIT ?`,
    [limit],
  );
  return (rows as Row[]).map((r) => ({
    name: r.user_name,
    email: r.user_email,
    facility: r.facility_name,
    date: toIso(r.created_at),
    status: r.status,
  }));
}

// Jumlah data per hari. Waktu di DB = UTC, digeser +7 jam (WIB).
// Nama tabel/kolom hanya berasal dari kode ini, bukan dari input pengguna.
export async function dailyCounts(
  table: string,
  col: string,
  start: string,
  end: string,
  days: number,
  extraWhere = "",
  groupCol?: string,
): Promise<Map<string, number[]>> {
  const t = `DATE_ADD(${col}, INTERVAL 7 HOUR)`;
  const sel = groupCol ? `${groupCol} AS label` : `'_' AS label`;
  const grp = groupCol ? `, ${groupCol}` : "";
  const [rows] = await getPool().query(
    `SELECT DAY(${t}) AS d, ${sel}, COUNT(*) AS c
       FROM ${table}
      WHERE ${t} >= ? AND ${t} < ? ${extraWhere}
      GROUP BY DAY(${t}) ${grp}`,
    [start, end],
  );
  const out = new Map<string, number[]>();
  for (const r of rows as Row[]) {
    const arr = out.get(String(r.label)) || new Array(days).fill(0);
    const idx = Number(r.d) - 1;
    if (idx >= 0 && idx < days) arr[idx] += Number(r.c);
    out.set(String(r.label), arr);
  }
  return out;
}