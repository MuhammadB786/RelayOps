import { test } from "node:test";
import assert from "node:assert/strict";
import { toPostgres } from "../lib/db.ts";

test("placeholders are numbered for Postgres", () => {
  assert.equal(
    toPostgres("SELECT * FROM members WHERE workspace=? AND user_id=?"),
    "SELECT * FROM members WHERE workspace=$1 AND user_id=$2",
  );
});

test("changes() becomes the previous statement's row count inside a batch", () => {
  assert.equal(
    toPostgres("INSERT INTO events(id) SELECT ? WHERE changes()=1", 1),
    "INSERT INTO events(id) SELECT $1 WHERE 1=1",
  );
  assert.equal(
    toPostgres("INSERT INTO events(id) SELECT ? WHERE changes()=1", 0),
    "INSERT INTO events(id) SELECT $1 WHERE 0=1",
  );
  assert.throws(() => toPostgres("SELECT changes()"), /batch/);
});
