import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

// Keep the imported SQLite/D1 schema and SQL rather than silently replacing the database.
// Local development is isolated; production connects to the original D1 database over HTTPS.
const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const database = process.env.CLOUDFLARE_D1_DATABASE_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
const remote = Boolean(account && database && token);
if (process.env.NODE_ENV === "production" && !remote) {
  throw new Error("Connect the original Cloudflare D1 database before publishing (CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_DATABASE_ID, CLOUDFLARE_API_TOKEN).");
}
if ([account, database, token].some(Boolean) && !remote) {
  throw new Error("Incomplete Cloudflare D1 configuration.");
}

let sqlite: DatabaseSync | undefined;
if (!remote) {
  const directory = path.resolve(process.cwd(), ".data");
  fs.mkdirSync(directory, { recursive: true });
  sqlite = new DatabaseSync(path.join(directory, "pulsegay.sqlite"));
  sqlite.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;");
  sqlite.exec("CREATE TABLE IF NOT EXISTS _local_migrations (name TEXT PRIMARY KEY)");
  for (const name of fs.readdirSync(path.resolve("drizzle")).filter(n => n.endsWith(".sql")).sort()) {
    if (sqlite.prepare("SELECT name FROM _local_migrations WHERE name=?").get(name)) continue;
    sqlite.exec("BEGIN");
    try {
      sqlite.exec(fs.readFileSync(path.resolve("drizzle", name), "utf8"));
      sqlite.prepare("INSERT INTO _local_migrations(name) VALUES (?)").run(name);
      sqlite.exec("COMMIT");
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
  }
}

async function remoteQuery(statements: Statement[]) {
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account!)}/d1/database/${encodeURIComponent(database!)}/query`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ batch: statements.map(s => s.remoteInput()) }),
      signal: AbortSignal.timeout(30_000),
    },
  );
  const data = await response.json() as any;
  if (!response.ok || !data.success || data.result?.some((r: any) => !r.success)) {
    throw new Error("Cloudflare D1 request failed");
  }
  return data.result;
}

class Statement {
  constructor(public sql: string, public values: any[] = []) {}
  bind(...values: any[]) { return new Statement(this.sql, values); }
  remoteInput() {
    const params: any[] = [];
    let anonymous = 0;
    const sql = this.sql.replace(/\?(\d+)?/g, (_, index) => {
      const value = this.values[index ? Number(index) - 1 : anonymous++];
      // REST cannot bind native byte buffers; unhex preserves the SQLite BLOB type.
      if (value instanceof Uint8Array || value instanceof ArrayBuffer) {
        params.push(Buffer.from(value instanceof ArrayBuffer ? new Uint8Array(value) : value).toString("hex"));
        return "unhex(?)";
      }
      params.push(value);
      return "?";
    });
    return { sql, params };
  }
  private local() {
    // D1 supports ?1 reused in SQL; normalize to anonymous parameters for node:sqlite.
    const args: any[] = [];
    let anonymous = 0;
    const query = this.sql.replace(/\?(\d+)?/g, (_, index) => {
      args.push(this.values[index ? Number(index) - 1 : anonymous++]);
      return "?";
    });
    return { statement: sqlite!.prepare(query), args };
  }
  async all() {
    if (remote) return (await remoteQuery([this]))[0];
    const { statement, args } = this.local();
    return { results: statement.all(...args), success: true, meta: {} };
  }
  async first<T = any>(column?: string): Promise<T | null> {
    const result = await this.all();
    const row = result.results[0];
    return row ? (column ? row[column] : row) : null;
  }
  async run() {
    if (remote) return (await remoteQuery([this]))[0];
    const { statement, args } = this.local();
    const info = statement.run(...args);
    return { success: true, meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) } };
  }
}

export const databaseMode = remote ? "cloudflare-d1" : "local-development";
export const DB = {
  prepare(sql: string) { return new Statement(sql); },
  async batch(statements: Statement[]) {
    if (remote) return remoteQuery(statements);
    sqlite!.exec("BEGIN");
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      sqlite!.exec("COMMIT");
      return results;
    } catch (error) {
      sqlite!.exec("ROLLBACK");
      throw error;
    }
  },
};
