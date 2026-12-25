import { test, assert, equal, db, isDeployMachine } from "@elements/app";
import { seedStatements } from "./seed-sql";
import type { TimeColumns } from "./seed-sql";

/*
 * Two kinds of test. The first reads the statements seedStatements writes
 * for a small dump. The second reads the demo's rows in the test database
 * and checks what must hold on whatever day the migration was applied and
 * on whatever day the test runs. The demo migration is applied in the
 * development environment only, so the test database of a deploy machine
 * has no demo row. The first test of the second kind asserts the rows in
 * development and their absence on a deploy machine.
 */

const TIMES = new Map<string, TimeColumns>([
  ["store_orders.orders", new Map([["placed_at", "timestamptz"]])],
  ["accounting_ledger.transactions", new Map([["posted_on", "date"]])],
]);

const DUMP = [
  "INSERT INTO store_orders.orders (id, placed_at, paid_at, canceled_at) VALUES",
  "\t('o1', '2026-12-23 17:00:00+00', NULL, NULL);",
  "INSERT INTO store_orders.lines (id, order_id) VALUES",
  "\t('l1', 'o1');",
  "INSERT INTO accounting_ledger.transactions (id, posted_on, memo, status, source, source_id) VALUES",
  "\t('t1', '2026-12-23', 'Order #1', 'posted', 'store.order', 'o1');",
  "INSERT INTO accounting_ledger.entries (id, transaction_id) VALUES",
  "\t('e1', 't1');",
  "SELECT pg_catalog.setval('store_orders.order_numbers', 1001, true);",
];

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

test("demo migration statements", () => {
  const sql = seedStatements(DUMP, TIMES, "2026-12-23").join("\n");

  test("the dump's rows go into temporary tables, and no row is inserted into a real table as written", () => {
    assert(sql.includes("INSERT INTO demo_s_store_orders_orders (id, placed_at, paid_at, canceled_at) VALUES"));
    assert(!sql.includes("INSERT INTO store_orders.orders"));
  });

  test("besides the reference day, the only days written are the two in the dump's own rows", () => {
    equal(count(sql.replaceAll("date '2026-12-23'", ""), "2026-12-23"), 2);
  });

  test("a time is moved to the day the migration is applied, and an order placed after now is left out", () => {
    assert(sql.includes("s.placed_at + a.shift as placed_at"));
    assert(sql.includes("(s.placed_at is null or s.placed_at + a.shift <= a.now_at)"));
  });

  test("an order's lines and its journal entry are kept only with the order", () => {
    assert(sql.includes("where s.order_id in (select id from demo_k_store_orders_orders);"));
    assert(sql.includes("when 'store.order' then s.source_id in (select id::text from demo_k_store_orders_orders)"));
  });

  test("the journal is loaded as drafts, then its entries, then posted", () => {
    const draft = sql.indexOf("'draft'::text");
    const entries = sql.indexOf("insert into accounting_ledger.entries");
    const post = sql.indexOf("set status = 'posted'");

    assert(draft > 0 && draft < entries && entries < post);
  });

  test("the sequence is moved after the load, and the temporary tables are dropped", () => {
    assert(sql.indexOf("setval('store_orders.order_numbers'") > sql.indexOf("insert into store_orders.orders"));
    assert(sql.includes("drop table demo_anchor, demo_s_store_orders_orders"));
  });

  test("a role is inserted only when no role has its name, and a user's role is found by its name", () => {
    const roles = seedStatements(
      [
        "INSERT INTO auth.roles (id, created_at, updated_at, name) VALUES",
        "\t('r1', '2026-12-23 17:00:00+00', '2026-12-23 17:00:00+00', 'owner');",
        "INSERT INTO auth.user_roles (user_id, role_id, created_at, updated_at) VALUES",
        "\t('u1', 'r1', '2026-12-23 17:00:00+00', '2026-12-23 17:00:00+00');",
      ],
      new Map(),
      "2026-12-23",
    ).join("\n");

    assert(
      roles.includes(
        [
          "insert into auth.roles (id, created_at, updated_at, name)",
          "select id, created_at, updated_at, name",
          "from demo_k_auth_roles",
          "order by demo_row",
          "on conflict (name) do nothing;",
        ].join("\n"),
      ),
      "the roles are not inserted with on conflict (name) do nothing",
    );

    assert(
      roles.includes(
        [
          "insert into auth.user_roles (user_id, role_id, created_at, updated_at)",
          "select user_id, (",
          "  select r.id",
          "  from auth.roles r",
          "  join demo_k_auth_roles k on k.name = r.name",
          "  where k.id = demo_k_auth_user_roles.role_id",
          "), created_at, updated_at",
          "from demo_k_auth_user_roles",
          "order by demo_row;",
        ].join("\n"),
      ),
      "a user's role is not found by its name",
    );
  });
});

test("the demo's rows, on any day", () => {
  test("a development database has the demo's orders and their journal entries, and a deploy machine's has no order", () => {
    const rows = db.query<{ orders: number; entries: number }>`
      select
        (select count(*) from storeOrders.orders)::int as orders,
        (select count(*) from accountingLedger.transactions where source = 'store.order')::int as entries
    `.firstOrThrow();

    if (process.env.ENV === "development") {
      assert(rows.orders > 0, "a development database has no demo order");
      assert(rows.entries > 0, "a development database has no journal entry of a demo order");
    } else if (isDeployMachine()) {
      equal(rows, { orders: 0, entries: 0 });
    }
  });

  test("nothing is dated after now", () => {
    const future = db.query<{ count: number }>`
      select (
        (select count(*) from storeOrders.orders where placedAt > now() or paidAt > now())
        + (select count(*) from storeOrders.fulfillments where shippedAt > now())
        + (select count(*) from storeOrders.refunds where refundedAt > now())
        + (select count(*) from storeInventory.movements where occurredAt > now())
        + (select count(*) from accountingLedger.transactions where postedOn > (now() at time zone 'utc')::date)
        + (select count(*) from communityIssues.issues where lastActivityAt > now())
      )::int as count
    `.firstOrThrow();

    equal(future.count, 0);
  });

  test("every paid order has its journal entry, and the books balance", () => {
    const books = db.query<{ missing: number; difference: number }>`
      select
        (
          select count(*)
          from storeOrders.orders o
          where
            o.paidAt is not null
            and not exists (
              select 1
              from accountingLedger.transactions t
              where t.source = 'store.order' and t.sourceId = o.id::text
            )
        )::int as missing,
        (select coalesce(sum(debitCents) - sum(creditCents), 0) from accountingLedger.entries)::int as difference
    `.firstOrThrow();

    equal(books.missing, 0);
    equal(books.difference, 0);
  });

  test("no variant has sold more than it received", () => {
    const short = db.query<{ count: number }>`
      select count(*)::int as count
      from (
        select variantId
        from storeInventory.movements
        group by variantId
        having sum(quantity) < 0
      ) x
    `.firstOrThrow();

    equal(short.count, 0);
  });
});
