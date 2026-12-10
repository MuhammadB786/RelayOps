import postgres from "postgres";

// A small D1-shaped wrapper over Postgres (Supabase, via the Supavisor
// pooler) so the route handlers keep their prepare/bind/batch structure.
// `?` placeholders become $1..$n. Inside batch(), `changes()` is replaced
// with the row count of the previous statement, which mirrors SQLite's
// changes() for the "INSERT ... SELECT ... WHERE changes()=1" pattern.

type Row = Record<string, unknown>;
type Sql = postgres.Sql | postgres.TransactionSql;

let client: postgres.Sql | null = null;
function sql(): postgres.Sql {
  if (client) return client;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Database is not configured.");
  client = postgres(url, {
    prepare: false, // required by the transaction-mode pooler
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  return client;
}

export function toPostgres(query: string, changes?: number): string {
  let n = 0;
  let out = query.replace(/\?/g, () => "$" + ++n);
  if (changes !== undefined) out = out.replace(/changes\(\)/g, String(changes));
  else if (/changes\(\)/.test(out))
    throw new Error("changes() is only available inside batch().");
  return out;
}

export class Statement {
  readonly params: unknown[] = [];
  readonly query: string;
  constructor(query: string) {
    this.query = query;
  }
  bind(...params: unknown[]) {
    const s = new Statement(this.query);
    s.params.push(...params.map((p) => (p === undefined ? null : p)));
    return s;
  }
  async exec(tx: Sql, changes?: number) {
    const rows = await tx.unsafe(
      toPostgres(this.query, changes),
      this.params as postgres.ParameterOrJSON<never>[],
    );
    return { results: [...rows] as Row[], meta: { changes: rows.count ?? 0 } };
  }
  async first<T = Row>(): Promise<T | null> {
    const { results } = await this.exec(sql());
    return (results[0] as T) ?? null;
  }
  async all<T = Row>(): Promise<{ results: T[] }> {
    const { results } = await this.exec(sql());
    return { results: results as T[] };
  }
  async run() {
    return this.exec(sql());
  }
}

export const db = {
  prepare(query: string) {
    return new Statement(query);
  },
  // All statements run in one transaction, like D1's batch().
  async batch(statements: Statement[]) {
    return sql().begin(async (tx) => {
      const out: { results: Row[]; meta: { changes: number } }[] = [];
      let changes = 0;
      for (const s of statements) {
        const r = await s.exec(tx, changes);
        changes = r.meta.changes;
        out.push(r);
      }
      return out;
    });
  },
};
