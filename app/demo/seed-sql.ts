/*
 * Turns a dump of the demo's rows into a migration whose dates are worked
 * out when it is applied. The generator writes the demo for one reference
 * day and dumps it, so every time in the dump is a literal. A migration of
 * literals goes stale: the day after, the Today page has no orders. This
 * file writes a migration that
 *
 *   1. loads the dump into temporary tables, as it is;
 *   2. reads today from the database's clock;
 *   3. inserts each row into its real table with every time moved by the
 *      days between the reference day and today, and leaves out a row
 *      whose time is after now, with every row that hangs on it.
 *
 * So a database made on any day holds a store whose last order was placed
 * within the last hours, and nothing in it is dated in the future.
 *
 * An order belongs to a day and an hour, so it moves by whole days and
 * keeps its time of day. Two kinds of row belong to something else. A
 * payout belongs to a week: the processor pays out on Mondays, so a payout
 * is dated the first Monday on or after its moved day. A month's costs
 * belong to a month: they are dated the last day of their month, counted
 * back from this month, or today for the month in progress.
 *
 * Rows that depend on each other are kept or left out together. An order
 * placed after now is left out with its lines, its address, its tax lines,
 * its payment's journal entry and its stock movements. A shipment, a refund
 * or a support request dated after now is left out with its own rows.
 *
 * Today is `(now() at time zone 'utc')::date`, because the store's days
 * are UTC days. To apply the migration as if on another day, for a check,
 * set `demo.today` in the session first: `set demo.today = '2028-02-29'`.
 * The migration leaves it unset.
 */

/** The date and time columns of a table, by name: "timestamptz" or "date". */
export type TimeColumns = Map<string, "timestamptz" | "date">;

/* One table of the dump. */
interface DumpTable {
  /** "store_orders.orders" */
  name: string;
  columns: string[];

  /** " OVERRIDING SYSTEM VALUE" for a table with an identity column, or "". */
  overriding: string;
}

const HEADER = /^INSERT INTO (\S+) \((.*)\)( OVERRIDING SYSTEM VALUE)? VALUES$/;

const ORDERS = "store_orders.orders";
const REFUNDS = "store_orders.refunds";
const FULFILLMENTS = "store_orders.fulfillments";
const CARTS = "store_cart.carts";
const CART_LINES = "store_cart.lines";
const TRANSACTIONS = "accounting_ledger.transactions";
const ENTRIES = "accounting_ledger.entries";
const ISSUES = "community_issues.issues";
const ROLES = "auth.roles";
const USER_ROLES = "auth.user_roles";

/* The temporary table a table of the dump is loaded into. */
function stageOf(table: string): string {
  return `demo_s_${table.replace(".", "_")}`;
}

/* The view of the rows of a table that are kept, with their times moved. */
function keptOf(table: string): string {
  return `demo_k_${table.replace(".", "_")}`;
}

/* A time of the dump, moved to the day the migration is applied. */
function moved(column: string): string {
  return `s.${column} + a.shift`;
}

/* True for a time that has happened by the time the migration is applied. A row with no such time passes. */
function happened(column: string): string {
  return `(s.${column} is null or ${moved(column)} <= a.now_at)`;
}

/* True for a row whose parent row is kept. */
function parentKept(column: string, parent: string): string {
  return `s.${column} in (select id from ${keptOf(parent)})`;
}

/* A posted transaction's day. See the top of the file for the two kinds that do not move by days. */
function postedOn(referenceDay: string): string {
  const movedDay = "(s.posted_on + a.shift_days)";
  const monthsBack = `(extract(year from age(date_trunc('month', date '${referenceDay}'), (s.source_id || '-01')::date)) * 12
          + extract(month from age(date_trunc('month', date '${referenceDay}'), (s.source_id || '-01')::date)))::int`;

  return `case
      when s.source = 'store.payout' then ${movedDay} + ((8 - extract(isodow from ${movedDay})::int) % 7)
      when s.source = 'demo.costs' then least(
        (date_trunc('month', a.today) - make_interval(months => ${monthsBack}) + interval '1 month - 1 day')::date,
        a.today
      )
      else ${movedDay}
    end`;
}

/* The month a month's costs are of, as "2026-11", counted back from this month. */
function costsMonth(referenceDay: string): string {
  return `to_char(
      date_trunc('month', a.today) - make_interval(months => (
        extract(year from age(date_trunc('month', date '${referenceDay}'), (s.source_id || '-01')::date)) * 12
        + extract(month from age(date_trunc('month', date '${referenceDay}'), (s.source_id || '-01')::date))
      )::int),
      'YYYY-MM'
    )`;
}

/* What a column of a kept row holds. */
function valueOf(table: DumpTable, column: string, times: TimeColumns, referenceDay: string): string {
  const bare = column.replaceAll('"', "");

  if (table.name === TRANSACTIONS && bare === "posted_on") {
    return `${postedOn(referenceDay)} as posted_on`;
  }

  // A month's costs name their month in their id and in their memo.
  if (table.name === TRANSACTIONS && bare === "source_id") {
    return `case when s.source = 'demo.costs' then ${costsMonth(referenceDay)} else s.source_id end as source_id`;
  }

  if (table.name === TRANSACTIONS && bare === "memo") {
    return `case when s.source = 'demo.costs' then replace(s.memo, s.source_id, ${costsMonth(referenceDay)}) else s.memo end as memo`;
  }

  switch (times.get(bare)) {
    case "timestamptz":
      return `${moved(column)} as ${column}`;

    case "date":
      return `s.${column} + a.shift_days as ${column}`;

    default:
      return `s.${column}`;
  }
}

/* Which rows of a table are kept. Every other table keeps all its rows. */
function keepRule(table: string, referenceDay: string): string {
  switch (table) {
    case ORDERS:
      return `${happened("placed_at")} and ${happened("paid_at")} and ${happened("canceled_at")}`;

    case "store_orders.addresses":
    case "store_orders.lines":
    case "store_orders.tax_lines":
      return parentKept("order_id", ORDERS);

    case FULFILLMENTS:
      return `${happened("shipped_at")} and ${parentKept("order_id", ORDERS)}`;

    case "store_orders.fulfillment_lines":
      return parentKept("fulfillment_id", FULFILLMENTS);

    case REFUNDS:
      return `${happened("refunded_at")} and ${parentKept("order_id", ORDERS)}`;

    case "store_orders.refund_lines":
      return parentKept("refund_id", REFUNDS);

    case "store_orders.events":
      return `${happened("occurred_at")} and ${parentKept("order_id", ORDERS)}`;

    // A movement that names an order goes with the order. A delivery or a
    // count names none and goes by its own time.
    case "store_inventory.movements":
      return `${happened("occurred_at")} and (
      s.reference is null
      or s.reference not in (select id from ${stageOf(ORDERS)})
      or ${parentKept("reference", ORDERS)}
    )`;

    case "store_inventory.reservations":
      return `s.reference not in (select id from ${stageOf(ORDERS)}) or ${parentKept("reference", ORDERS)}`;

    case CARTS:
      return `${happened("created_at")} and ${happened("ordered_at")}`;

    case CART_LINES:
      return parentKept("cart_id", CARTS);

    // The entry of a sale goes with its order and the entry of a refund
    // with its refund. Every other entry goes by its day.
    case TRANSACTIONS:
      return `case s.source
      when 'store.order' then s.source_id in (select id::text from ${keptOf(ORDERS)})
      when 'store.refund' then s.source_id in (select id::text from ${keptOf(REFUNDS)})
      else ${postedOn(referenceDay)} <= a.today
    end`;

    case ENTRIES:
      return parentKept("transaction_id", TRANSACTIONS);

    // A request whose last reply is after now is left out whole, so no
    // request reads as answered before its answer.
    case ISSUES:
      return happened("last_activity_at");

    case "community_issues.comments":
    case "community_issues.events":
    case "community_issues.issue_labels":
      return parentKept("issue_id", ISSUES);

    default:
      return "true";
  }
}

/* The views are made parents first, because a child's view reads its parent's. */
const PARENTS_FIRST = [ORDERS, FULFILLMENTS, REFUNDS, CARTS, TRANSACTIONS, ISSUES];

function anchor(referenceDay: string): string {
  return `-- Today, from the database's clock, and how far it is from the day the
-- demo was written for. A check sets demo.today to apply it as another day.
create temp table demo_anchor as
select
  d.today,
  d.today - date '${referenceDay}' as shift_days,
  make_interval(hours => 24 * (d.today - date '${referenceDay}')) as shift,
  now() + make_interval(hours => 24 * (d.today - (now() at time zone 'utc')::date)) as now_at
from (
  select coalesce(nullif(current_setting('demo.today', true), '')::date, (now() at time zone 'utc')::date) as today
) d;`;
}

function stage(table: DumpTable): string {
  const name = stageOf(table.name);

  return [
    `create temp table ${name} as select ${table.columns.join(", ")} from ${table.name} limit 0;`,
    `alter table ${name} add column demo_row bigserial;`,
  ].join("\n");
}

function keptView(table: DumpTable, times: TimeColumns, referenceDay: string): string {
  const values = table.columns.map((column) => valueOf(table, column, times, referenceDay));

  // A user has one open cart at a time, so a user's carts are loaded one
  // round at a time: the ordered ones oldest first, then the open one.
  if (table.name === CARTS) {
    values.push(`case
      when s.user_id is null then 0
      else row_number() over (partition by s.user_id order by (s.status = 'open'), s.created_at) - 1
    end as demo_round`);
  }

  return [
    `create temp view ${keptOf(table.name)} as`,
    "select",
    `  ${[...values, "s.demo_row"].join(",\n  ")}`,
    `from ${stageOf(table.name)} s`,
    "cross join demo_anchor a",
    `where ${keepRule(table.name, referenceDay)};`,
  ].join("\n");
}

/* The columns of an insert's select, with some replaced. */
function selected(table: DumpTable, replaced: Record<string, string> = {}): string {
  return table.columns.map((column) => replaced[column] ?? column).join(", ");
}

function load(table: DumpTable, replaced: Record<string, string> = {}, where: string = ""): string {
  return [
    `insert into ${table.name} (${table.columns.join(", ")})${table.overriding.toLowerCase()}`,
    `select ${selected(table, replaced)}`,
    `from ${keptOf(table.name)}`,
    `${where === "" ? "" : `where ${where}\n`}order by demo_row;`,
  ].join("\n");
}

/*
 * The cart refuses a line added to an ordered cart, so each round inserts
 * its carts open, then their lines, and then marks ordered the carts an
 * order was placed from.
 */
function loadCarts(carts: DumpTable, lines: DumpTable | undefined): string {
  const open = { status: "'open'::text", ordered_at: "null::timestamptz" };
  const lineLoad = lines
    ? load(lines, {}, `cart_id in (select id from ${keptOf(CARTS)} where demo_round = this_round)`)
    : "";

  return [
    "do $$",
    "declare",
    "  this_round int;",
    "begin",
    `  for this_round in select distinct demo_round from ${keptOf(CARTS)} order by 1 loop`,
    load(carts, open, "demo_round = this_round"),
    lineLoad,
    "    update store_cart.carts c",
    "    set status = k.status, ordered_at = k.ordered_at",
    `    from ${keptOf(CARTS)} k`,
    "    where k.id = c.id and k.demo_round = this_round and k.status = 'ordered';",
    "  end loop;",
    "end $$;",
  ].join("\n");
}

/*
 * The ledger takes a transaction as a draft, then its entries, and then
 * posts it, which is when it checks that the entries balance.
 */
function loadJournal(transactions: DumpTable, entries: DumpTable | undefined): string {
  const draft = { status: "'draft'::text" };

  return [
    load(transactions, draft),
    entries ? load(entries) : "",
    "update accounting_ledger.transactions\nset status = 'posted'\nwhere status = 'draft';",
  ].join("\n\n");
}

/*
 * A role name may already be a row when the demo migration runs: the
 * migration that declares the store's role names applies in every
 * environment, before this one or after it. So a role of the dump is
 * inserted only when no role has its name.
 */
function loadRoles(roles: DumpTable): string {
  return [
    `insert into ${roles.name} (${roles.columns.join(", ")})`,
    `select ${selected(roles)}`,
    `from ${keptOf(roles.name)}`,
    "order by demo_row",
    "on conflict (name) do nothing;",
  ].join("\n");
}

/*
 * A user's role is found by its name, so the row points at the role the
 * database has, whichever migration inserted it.
 */
function loadUserRoles(userRoles: DumpTable): string {
  const kept = keptOf(USER_ROLES);
  const roleId = [
    "(",
    "  select r.id",
    `  from ${ROLES} r`,
    `  join ${keptOf(ROLES)} k on k.name = r.name`,
    `  where k.id = ${kept}.role_id`,
    ")",
  ].join("\n");

  return load(userRoles, { role_id: roleId });
}

/**
 * The statements of the demo migration, from the lines of a dump made with
 * `pg_dump --data-only --column-inserts`. `times` gives the date and time
 * columns of each table, and `referenceDay` is the UTC day the demo in the
 * dump ends on.
 */
export function seedStatements(rows: string[], times: Map<string, TimeColumns>, referenceDay: string): string[] {
  const tables: DumpTable[] = [];
  const staged: string[] = [];
  const after: string[] = [];
  let inInsert = false;

  for (const row of rows) {
    const header = HEADER.exec(row);

    if (header) {
      const [, name, columns, overriding] = header;

      if (!tables.some((table) => table.name === name)) {
        tables.push({ name, columns: columns.split(", "), overriding: overriding ?? "" });
      }

      staged.push(`INSERT INTO ${stageOf(name)} (${columns}) VALUES`);
      inInsert = true;

      continue;
    }

    // A statement that moves a sequence past the rows of the dump runs
    // after the load. Every other line is a row, or the rest of a row
    // whose text has a line break in it.
    if (!inInsert || row.startsWith("SELECT pg_catalog.setval(")) {
      after.push(row);
    } else {
      staged.push(row);
    }
  }

  const byName = new Map(tables.map((table) => [table.name, table]));
  const inViewOrder = [...tables].sort((a, b) => {
    const rank = (table: DumpTable): number => (PARENTS_FIRST.includes(table.name) ? PARENTS_FIRST.indexOf(table.name) : 99);

    return rank(a) - rank(b);
  });

  const loads: string[] = [];

  for (const table of tables) {
    switch (table.name) {
      case CARTS:
        loads.push(loadCarts(table, byName.get(CART_LINES)));
        break;

      case TRANSACTIONS:
        loads.push(loadJournal(table, byName.get(ENTRIES)));
        break;

      case ROLES:
        loads.push(loadRoles(table));
        break;

      case USER_ROLES:
        loads.push(loadUserRoles(table));
        break;

      // Loaded with their parents, above.
      case CART_LINES:
      case ENTRIES:
        break;

      default:
        loads.push(load(table));
    }
  }

  const stages = tables.map((table) => stageOf(table.name));

  return [
    "-- demo: the anchor",
    anchor(referenceDay),
    "",
    "-- demo: the rows as they were written, in temporary tables",
    ...tables.map(stage),
    "",
    ...staged,
    "",
    "-- demo: the rows that are kept, with their times moved to today",
    ...inViewOrder.map((table) => `${keptView(table, times.get(table.name) ?? new Map(), referenceDay)}\n`),
    "-- demo: the load",
    ...loads.map((statement) => `${statement}\n`),
    ...after,
    "",
    `drop table demo_anchor, ${stages.join(", ")} cascade;`,
  ];
}
