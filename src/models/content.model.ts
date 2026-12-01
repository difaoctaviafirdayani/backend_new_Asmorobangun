// REPOSITORY KONTEN — artikel, pengumuman, galeri, FAQ, edukasi budaya (MySQL).
import { nanoid } from "nanoid";
import { getPool } from "../database/mysql";
import { TABLE_OPTS, toIso, toDate, escapeLike } from "../database/table";
import { readDB } from "../database/db";

type Row = Record<string, any>;

interface ContentSpec {
  cols: string[];
  dates: string[];
  bools: string[];
  order: string;
}

const SPECS: Record<string, ContentSpec> = {
  articles: {
    cols: ["id", "slug", "title", "excerpt", "content", "image", "category", "author", "date", "featured"],
    dates: ["date"],
    bools: ["featured"],
    order: "`date` DESC",
  },
  announcements: {
    cols: ["id", "title", "body", "type", "color", "image", "date"],
    dates: ["date"],
    bools: [],
    order: "`date` DESC",
  },
  gallery: {
    cols: ["id", "title", "caption", "image", "date"],
    dates: ["date"],
    bools: [],
    order: "`date` DESC",
  },
  faqs: {
    cols: ["id", "question", "answer"],
    dates: [],
    bools: [],
    order: "seq ASC",
  },
};

function rowToObj(spec: ContentSpec, row: Row | undefined): Row | null {
  if (!row) return null;
  const out: Row = {};
  for (const c of spec.cols) {
    let v = row[c];
    if (spec.dates.includes(c)) v = toIso(v);
    if (spec.bools.includes(c)) v = !!v;
    out[c] = v;
  }
  return out;
}

function toDbValue(spec: ContentSpec, col: string, v: any): any {
  if (spec.dates.includes(col)) return toDate(v);
  if (spec.bools.includes(col)) return v ? 1 : 0;
  return v === undefined ? null : v;
}

function makeContentRepo(table: string) {
  const spec = SPECS[table];
  const colList = spec.cols.map((c) => `\`${c}\``).join(", ");

  return {
    async list(): Promise<Row[]> {
      const [rows] = await getPool().query(`SELECT ${colList} FROM \`${table}\` ORDER BY ${spec.order}`);
      return (rows as Row[]).map((r) => rowToObj(spec, r) as Row);
    },

    // Paginasi: ambil satu halaman saja + total seluruh data.
    // "id" ditambahkan di ORDER BY supaya urutan stabil kalau ada data dengan tanggal sama.
    async listPage(limit: number, offset: number): Promise<{ items: Row[]; total: number }> {
      const [rows] = await getPool().query(
        `SELECT ${colList} FROM \`${table}\` ORDER BY ${spec.order}, id LIMIT ? OFFSET ?`,
        [limit, offset]
      );
      const [cnt] = await getPool().query(`SELECT COUNT(*) AS total FROM \`${table}\``);
      return {
        items: (rows as Row[]).map((r) => rowToObj(spec, r) as Row),
        total: Number((cnt as any)[0].total),
      };
    },
        // Cari + filter + urut + paginasi di SQL. limit kosong = tanpa batas (respons lama).
    async query(
      opts: {
        search?: string;
        searchCols?: string[];
        filters?: Record<string, string | undefined>;
        sort?: string;
        dir?: "ASC" | "DESC";
        limit?: number;
        offset?: number;
      } = {}
    ): Promise<{ items: Row[]; total: number }> {
      const { search = "", searchCols = [], filters = {}, sort, dir = "DESC", limit, offset = 0 } = opts;
      const where: string[] = [];
      const params: unknown[] = [];
      const cols = searchCols.filter((c) => spec.cols.includes(c));
      if (search && cols.length) {
        where.push("(" + cols.map((c) => `\`${c}\` LIKE ?`).join(" OR ") + ")");
        cols.forEach(() => params.push(`%${escapeLike(search)}%`));
      }
      for (const [col, val] of Object.entries(filters)) {
        if (val && spec.cols.includes(col)) {
          where.push(`\`${col}\` = ?`); // collation utf8mb4_unicode_ci: tidak peka huruf besar/kecil
          params.push(val);
        }
      }
      const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
      const orderSql =
        sort && spec.cols.includes(sort) ? `\`${sort}\` ${dir === "ASC" ? "ASC" : "DESC"}, id` : `${spec.order}, id`;
      const pageSql = limit ? "LIMIT ? OFFSET ?" : "";
      const [rows] = await getPool().query(
        `SELECT ${colList} FROM \`${table}\` ${whereSql} ORDER BY ${orderSql} ${pageSql}`,
        limit ? [...params, limit, offset] : params
      );
      const [cnt] = await getPool().query(`SELECT COUNT(*) AS total FROM \`${table}\` ${whereSql}`, params);
      return {
        items: (rows as Row[]).map((r) => rowToObj(spec, r) as Row),
        total: Number((cnt as any)[0].total),
      };
    },

    async findById(id: string): Promise<Row | null> {
      const [rows] = await getPool().query(`SELECT ${colList} FROM \`${table}\` WHERE id = ? LIMIT 1`, [id]);
      return rowToObj(spec, rows[0]);
    },

    async insert(obj: Row): Promise<Row | null> {
      const cols = spec.cols.filter((c) => obj[c] !== undefined);
      await getPool().query(
        `INSERT INTO \`${table}\` (${cols.map((c) => `\`${c}\``).join(", ")})
         VALUES (${cols.map(() => "?").join(", ")})`,
        cols.map((c) => toDbValue(spec, c, obj[c]))
      );
      return this.findById(obj.id);
    },

    async patch(id: string, fields: Row): Promise<void> {
      const cols = spec.cols.filter((c) => c !== "id" && fields[c] !== undefined);
      if (!cols.length) return;
      await getPool().query(
        `UPDATE \`${table}\` SET ${cols.map((c) => `\`${c}\` = ?`).join(", ")} WHERE id = ?`,
        [...cols.map((c) => toDbValue(spec, c, fields[c])), id]
      );
    },

    async remove(id: string): Promise<void> {
      await getPool().query(`DELETE FROM \`${table}\` WHERE id = ?`, [id]);
    },
  };
}

export const articles = makeContentRepo("articles");
export const announcements = makeContentRepo("announcements");
export const gallery = makeContentRepo("gallery");
export const faqs = makeContentRepo("faqs");

interface TimelineItem {
  id?: string;
  year?: unknown;
  text?: unknown;
}

export const culture = {
  async get(): Promise<{ timeline: Array<{ id: string; year: string; text: string }>; paragraph: string; updatedAt: string | null }> {
    const pool = getPool();
    const [[info]] = await pool.query("SELECT paragraph, updated_at FROM culture_info WHERE id = 1");
    const [tl] = await pool.query("SELECT id, `year`, `text` FROM culture_timeline ORDER BY seq ASC");
    return {
      timeline: (tl as Row[]).map((t) => ({ id: t.id, year: t.year, text: t.text })),
      paragraph: info ? info.paragraph : "",
      updatedAt: info ? toIso(info.updated_at) : null,
    };
  },

  async update({ timeline, paragraph }: { timeline?: TimelineItem[]; paragraph?: unknown }): Promise<void> {
    const conn = await getPool().getConnection();
    try {
      await conn.beginTransaction();
      if (typeof paragraph === "string") {
        await conn.query("UPDATE culture_info SET paragraph = ? WHERE id = 1", [paragraph]);
      }
      if (Array.isArray(timeline)) {
        await conn.query("DELETE FROM culture_timeline");
        for (const t of timeline) {
          await conn.query("INSERT INTO culture_timeline (id, `year`, `text`) VALUES (?, ?, ?)", [
            t.id || `tl-${nanoid(6)}`,
            String(t.year ?? ""),
            String(t.text ?? ""),
          ]);
        }
      }
      await conn.query("UPDATE culture_info SET updated_at = ? WHERE id = 1", [new Date()]);
      await conn.commit();
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  },

  async addTimeline({ year, text }: { year: unknown; text: unknown }): Promise<{ id: string; year: unknown; text: unknown }> {
    const point = { id: `tl-${nanoid(6)}`, year, text };
    await getPool().query("INSERT INTO culture_timeline (id, `year`, `text`) VALUES (?, ?, ?)", [
      point.id,
      String(year),
      String(text),
    ]);
    return point;
  },

  async removeTimeline(id: string): Promise<void> {
    await getPool().query("DELETE FROM culture_timeline WHERE id = ?", [id]);
  },
};

export async function init(): Promise<void> {
  const pool = getPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS articles (
      id       VARCHAR(30)  NOT NULL PRIMARY KEY,
      slug     VARCHAR(190) NOT NULL,
      title    VARCHAR(255) NOT NULL,
      excerpt  TEXT         NULL,
      content  MEDIUMTEXT   NOT NULL,
      image    VARCHAR(255) NULL,
      category VARCHAR(100) NOT NULL DEFAULT 'Budaya',
      author   VARCHAR(100) NULL,
      \`date\`   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      featured TINYINT(1)   NOT NULL DEFAULT 0,
      UNIQUE KEY uq_articles_slug (slug),
      KEY idx_articles_date (\`date\`)
    ) ${TABLE_OPTS}`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS announcements (
      id     VARCHAR(30)  NOT NULL PRIMARY KEY,
      title  VARCHAR(255) NOT NULL,
      body   TEXT         NOT NULL,
      type   VARCHAR(100) NOT NULL DEFAULT 'Umum',
      color  VARCHAR(30)  NOT NULL DEFAULT 'brown',
      image  VARCHAR(255) NULL,
      \`date\` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      KEY idx_announcements_date (\`date\`)
    ) ${TABLE_OPTS}`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS gallery (
      id      VARCHAR(30)  NOT NULL PRIMARY KEY,
      title   VARCHAR(255) NOT NULL,
      caption TEXT         NULL,
      image   VARCHAR(255) NOT NULL,
      \`date\`  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      KEY idx_gallery_date (\`date\`)
    ) ${TABLE_OPTS}`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS faqs (
      id       VARCHAR(30)  NOT NULL PRIMARY KEY,
      seq      INT          NOT NULL AUTO_INCREMENT,
      question VARCHAR(500) NOT NULL,
      answer   TEXT         NOT NULL,
      UNIQUE KEY uq_faqs_seq (seq)
    ) ${TABLE_OPTS}`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS culture_info (
      id         TINYINT      NOT NULL PRIMARY KEY,
      paragraph  TEXT         NULL,
      updated_at DATETIME(3)  NULL
    ) ${TABLE_OPTS}`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS culture_timeline (
      id    VARCHAR(30)  NOT NULL PRIMARY KEY,
      seq   INT          NOT NULL AUTO_INCREMENT,
      \`year\` VARCHAR(100) NOT NULL,
      \`text\` TEXT         NOT NULL,
      UNIQUE KEY uq_timeline_seq (seq)
    ) ${TABLE_OPTS}`);

  await migrateFromJson();
}

async function isEmpty(table: string): Promise<boolean> {
  const [[{ total }]] = await getPool().query(`SELECT COUNT(*) AS total FROM \`${table}\``);
  return total === 0;
}

async function migrateFromJson(): Promise<void> {
  let json: Record<string, any> = {};
  try {
    json = readDB();
  } catch {
    json = {};
  }

  const repos = { articles, announcements, gallery, faqs };
  for (const [table, repo] of Object.entries(repos)) {
    if (!(await isEmpty(table))) continue;
    let masuk = 0;
    for (const item of json[table] || []) {
      if (!item.id) continue;
      await repo.insert(item);
      masuk += 1;
    }
    if (masuk) console.log(`Migrasi ${table} dari db.json -> MySQL: ${masuk} data dipindahkan.`);
  }

  const info = json.cultureInfo || {};
  await getPool().query(
    "INSERT IGNORE INTO culture_info (id, paragraph, updated_at) VALUES (1, ?, ?)",
    [info.paragraph || "", info.updatedAt ? toDate(info.updatedAt) : null]
  );
  if ((await isEmpty("culture_timeline")) && Array.isArray(info.timeline) && info.timeline.length) {
    for (const t of info.timeline) {
      await getPool().query("INSERT INTO culture_timeline (id, `year`, `text`) VALUES (?, ?, ?)", [
        t.id || `tl-${nanoid(6)}`,
        String(t.year ?? ""),
        String(t.text ?? ""),
      ]);
    }
    console.log(`Migrasi culture_timeline dari db.json -> MySQL: ${info.timeline.length} data dipindahkan.`);
  }
}