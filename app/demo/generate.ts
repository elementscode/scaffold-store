/*
 * Generates the migrations that put the demo in a fresh database:
 *
 *   app/migrations/<time>-store-reference-rows.migration.sql
 *     The chart of accounts, the shipping rates and the tax rates. It has no
 *     env option, so every environment gets these rows.
 *
 *   app/migrations/<time>-demo-store.migration.sql
 *     The three demo users with their passwords, the store's catalog with
 *     its photos, fourteen months of orders with their stock, shipments,
 *     refunds and journal entries, and the support requests. It is tagged
 *     env=development, so a deploy machine skips it.
 *
 * The demo is written through the packages' own functions (app/demo/data.ts),
 * so every hook posts to the ledger and moves stock as a live order does.
 * This program then reads the rows back with `elements db dump` and saves
 * them, with their ids, so the rows still point at each other.
 *
 * The demo migration holds no date of its own. The history is written for
 * one reference day, REFERENCE_DAY in app/demo/plan.ts, and the migration
 * moves every time to the day it is applied and leaves out what would be
 * after that moment: app/demo/seed-sql.ts says how. So a database made on
 * any day has orders up to the hour it was made, and the Today page has
 * takings. The file needs regenerating only when the demo itself changes:
 *
 *   1. Delete app/migrations/*-demo-store.migration.sql. The build rebuilds
 *      the development database without the demo rows.
 *   2. Run: elements run app/demo/generate.ts
 *
 * To write the history for another reference day:
 *
 *   DEMO_LAST_DAY=2026-12-22 elements run app/demo/generate.ts
 *
 * To save the file again from the rows the database already has, after a
 * change to app/demo/seed-sql.ts alone:
 *
 *   DEMO_RESAVE=1 elements run app/demo/generate.ts
 *
 * To apply the migration as if on another day, for a check, set demo.today
 * in the session that applies it: `set demo.today = '2028-02-29';`. The
 * migration as saved leaves it unset and reads the database's clock.
 *
 * The program resets the development database before it saves the file,
 * and the build then applies the new migration to the empty database. Every
 * row added to the development database by hand is lost, and everyone is
 * signed out.
 *
 * Migrations from the app and from every installed package apply in one
 * order, by the time at the start of the file name. The demo migration
 * inserts into the packages' tables, so it must sort after every package
 * migration. Its file is named with the time this program runs, or with a
 * time just after the newest package migration when that one is later.
 * After a package adds a migration, regenerate the demo migration.
 *
 * The reference migration is written only when the database has no chart of
 * accounts, which is when its file is deleted. To change the chart or the
 * rates it starts with, delete both files and run this program.
 */
import "../../setup";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { db } from "@elements/app";
import * as auth from "@elements/auth";
import * as accountingLedger from "@elements/accounting-ledger";
import * as communityIssues from "@elements/community-issues";
import type { IssuesOptions } from "@elements/community-issues";
import config from "#config";
import { ensureBooks } from "#app/shared/books/seed";
import { authorizeSupport } from "#app/shared/store-guard";
import { supportAssignees, supportPerson } from "#app/shared/support";
import { requestUrl } from "#app/shared/urls";
import { currentUserId } from "#app/shared/wiring";
import { ensureRates, writeDemoStore } from "./data";
import { REFERENCE_DAY, buildDemoPlan } from "./plan";
import { seedStatements } from "./seed-sql";
import type { TimeColumns } from "./seed-sql";
import { DEMO_USERS, ensureDemoUsers } from "./users";

const MIGRATIONS = "app/migrations";
const REFERENCE_NAME = "store-reference-rows.migration.sql";
const DEMO_NAME = "demo-store.migration.sql";

/* The tables of the reference migration. The demo migration leaves them out. */
const REFERENCE_TABLES = ["accounting_ledger.accounts", "store_orders.shipping_rates", "store_orders.tax_rates"];

/* The schemas the demo fills. */
const DEMO_SCHEMAS = [
  "auth",
  "auth_password",
  "accounting_ledger",
  "community_issues",
  "store_catalog",
  "store_inventory",
  "store_cart",
  "store_orders",
];

/*
 * Tables that are not demo rows: what a person did at the sign-in page,
 * what a shopper typed at checkout, and the one row that says through which
 * day the books are closed, which the ledger's own migration inserts.
 */
const LEFT_OUT = [
  "auth_password.attempts",
  "auth_password.resets",
  "accounting_ledger.books",
  "store_orders.checkout_drafts",
];

/* The day the demo's history is written for: DEMO_LAST_DAY when it is set, or else the reference day. */
function lastDay(): string {
  const given = process.env.DEMO_LAST_DAY ?? "";

  if (given === "") {
    return REFERENCE_DAY;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(given)) {
    throw new Error(`DEMO_LAST_DAY is a day such as 2026-12-22, not "${given}".`);
  }

  return given;
}

/* The time at the start of a migration's file name as 14 digits, or "" for a name with none. */
function stampOf(fileName: string): string {
  const digits = (/^[0-9-]+/.exec(fileName)?.[0] ?? "").replaceAll("-", "");

  return digits.length === 14 ? digits : "";
}

/* The migration files in a folder, or none when the folder does not exist. */
function migrationsIn(folder: string): string[] {
  if (!existsSync(folder)) {
    return [];
  }

  return readdirSync(folder).filter((name) => name.endsWith(".migration.sql"));
}

/* The newest time on a migration of an installed package. */
function newestPackageStamp(): string {
  const packages = "node_modules/@elements";
  let newest = "";

  for (const name of readdirSync(packages)) {
    const files = [
      ...migrationsIn(`${packages}/${name}/src/migrations`),
      ...migrationsIn(`${packages}/${name}/migrations`),
    ];

    for (const file of files) {
      if (stampOf(file) > newest) {
        newest = stampOf(file);
      }
    }
  }

  return newest;
}

/* A time as the 14 digits of a migration's file name, on this machine's clock. */
function stampAt(time: Date): string {
  const two = (value: number): string => String(value).padStart(2, "0");
  const day = `${time.getFullYear()}${two(time.getMonth() + 1)}${two(time.getDate())}`;

  return `${day}${two(time.getHours())}${two(time.getMinutes())}${two(time.getSeconds())}`;
}

/* The time of a 14 digit stamp. */
function timeOfStamp(stamp: string): Date {
  const part = (from: number, to: number): number => Number(stamp.slice(from, to));

  return new Date(part(0, 4), part(4, 6) - 1, part(6, 8), part(8, 10), part(10, 12), part(12, 14));
}

/*
 * The times for two new migration files, one second apart: now, or one
 * minute after the newest package migration when that is not in the past.
 */
function newStamps(): string[] {
  const afterPackages = new Date(timeOfStamp(newestPackageStamp() || "20000101000000").getTime() + 60000);
  const first = new Date(Math.max(Date.now(), afterPackages.getTime()));

  return [stampAt(first), stampAt(new Date(first.getTime() + 1000))];
}

/* The app's migration file whose name ends with a suffix, or "" when there is none. */
function appMigration(suffix: string): string {
  const name = migrationsIn(MIGRATIONS).find((each) => each.endsWith(suffix));

  return name ? `${MIGRATIONS}/${name}` : "";
}

/* Runs `elements` in the project and returns what it printed. */
function elements(args: string[]): string {
  return execFileSync("elements", args, { encoding: "utf8", maxBuffer: 1024 * 1024 * 1024 });
}

/*
 * The rows of some tables as insert statements, from pg_dump. Only the
 * insert statements and the calls that move a sequence past the inserted
 * rows are kept. pg_dump's comments and its session settings are dropped,
 * because a setting such as an empty search path would stay in force for
 * the migrations that run after this one.
 */
function dumpRows(pgDumpArgs: string[]): string[] {
  const sql = elements(["db", "dump", "--", "--data-only", "--column-inserts", ...pgDumpArgs]);

  return sql.split("\n").filter((line) => {
    const isSetting = line.startsWith("SET ") || line.startsWith("SELECT pg_catalog.set_config");
    const isComment = line.startsWith("--") || line.startsWith("\\");

    return line.trim() !== "" && !isSetting && !isComment;
  });
}

function tableArgs(option: string, tables: string[]): string[] {
  return tables.flatMap((table) => [option, table]);
}

function referenceRows(): string[] {
  return dumpRows(tableArgs("-t", REFERENCE_TABLES));
}

/* The demo rows: every row of the demo's schemas outside the reference tables. */
function demoRows(): string[] {
  return dumpRows([
    "--rows-per-insert",
    "200",
    ...tableArgs("-n", DEMO_SCHEMAS),
    ...tableArgs("-T", [...REFERENCE_TABLES, ...LEFT_OUT]),
  ]);
}

/* The date and time columns of every table of the demo's schemas, which the migration moves to the day it is applied. */
function timeColumns(): Map<string, TimeColumns> {
  const rows = db.query<{ fullName: string; columnName: string; dataType: string }>`
    select
      table_schema || '.' || table_name as full_name,
      column_name,
      data_type
    from information_schema.columns
    where
      table_schema = any(${DEMO_SCHEMAS})
      and data_type in ('timestamp with time zone', 'date')
  `.all();

  const byTable = new Map<string, TimeColumns>();

  for (const row of rows) {
    const columns: TimeColumns = byTable.get(row.fullName) ?? new Map();

    columns.set(row.columnName, row.dataType === "date" ? "date" : "timestamptz");
    byTable.set(row.fullName, columns);
  }

  return byTable;
}

function referenceMigration(rows: string[]): string {
  const header = [
    "-- The rows the store starts with in every environment: the chart of",
    "-- accounts, the shipping rates and the tax rates.",
    "-- Generated by app/demo/generate.ts from app/shared/books/chart.ts and",
    "-- the rates in app/demo/plan.ts.",
  ];

  return `${[...header, "", ...rows].join("\n")}\n`;
}

function demoMigration(day: string, rows: string[]): string {
  const header = [
    "-- The demo: three demo users and fourteen months of the history of an",
    "-- invented store. Every name, email and amount is invented. The rows are",
    `-- written for ${day}, and every time in them is moved to the day this`,
    "-- file is applied, so the history ends at the hour the database is made.",
    "-- Generated by app/demo/generate.ts. Do not edit it by hand: the top of",
    "-- that file says how to regenerate it.",
    "/** @migration env=development */",
  ];

  // The rows arrive in bulk, so Postgres is told to count them: the
  // ledger's check of the books and every list plan for the size the
  // tables now have.
  const footer = ["", "analyze;"];
  const statements = seedStatements(rows, timeColumns(), day);

  return `${[...header, "", ...statements, ...footer].join("\n")}\n`;
}

/* Saves the demo migration again from the rows the database has, under the name it has. */
function resave(): void {
  const file = appMigration(DEMO_NAME);

  if (file === "") {
    throw new Error(`There is no ${MIGRATIONS}/*-${DEMO_NAME} to save again. Run this without DEMO_RESAVE.`);
  }

  writeFileSync(file, demoMigration(lastDay(), demoRows()));
  console.log(`wrote ${file}`);
}

/*
 * True: the history is written with no email. The demo's orders are paid
 * and shipped with `notify: false`, and its support requests go through the
 * issues package's own functions, so nobody is emailed about a request that
 * was never filed. The switch is this program's own. The app has none: it
 * emails about every request.
 */
const WITHOUT_EMAIL = true;

/*
 * Gives the issues package the hooks of setup/packages.ts without the two
 * that schedule an email job, onOpened and onStatusChanged, for the rest of
 * this program's run. The program exits when the migration is written.
 */
function withoutSupportEmail(): void {
  communityIssues.configure(config.communityIssues as IssuesOptions, {
    authorize: authorizeSupport,
    trackingUrl: requestUrl,
    currentUserId,
    user: supportPerson,
    assignees: supportAssignees,
  });
}

async function main(): Promise<void> {
  if ((process.env.DEMO_RESAVE ?? "") !== "") {
    resave();
    process.exit(0);
  }

  if (WITHOUT_EMAIL) {
    withoutSupportEmail();
  }

  const hadChart = accountingLedger.listAccounts().length > 0;
  const hasEntries = accountingLedger.accountBalances().some((balance) => balance.entries > 0);
  const hasDemoUser = DEMO_USERS.some((demo) => auth.findUserByEmail(demo.email));

  if (hasEntries || hasDemoUser || appMigration(DEMO_NAME) !== "") {
    throw new Error(
      `The database already has demo rows. Delete ${MIGRATIONS}/*-${DEMO_NAME}, let the build finish, and run this again.`,
    );
  }

  ensureBooks();
  ensureRates();

  const reference = referenceRows();
  const plan = buildDemoPlan(lastDay());

  ensureDemoUsers();

  const counts = await writeDemoStore(plan);
  const demo = demoMigration(plan.lastDay, demoRows());
  const [referenceStamp, demoStamp] = newStamps();

  // The rows are in the database now, and a migration that inserts them
  // again would fail. The database is emptied first, and the build applies
  // the files below to it.
  elements(["db", "reset", "-force", "-json"]);

  if (!hadChart) {
    const referenceFile = `${MIGRATIONS}/${referenceStamp}-${REFERENCE_NAME}`;

    writeFileSync(referenceFile, referenceMigration(reference));
    console.log(`wrote ${referenceFile}`);
  }

  const demoFile = `${MIGRATIONS}/${demoStamp}-${DEMO_NAME}`;

  writeFileSync(demoFile, demo);
  console.log(`wrote ${demoFile}`);
  console.log(
    `${counts.products} products, ${counts.variants} variants, ${counts.orders} orders, ` +
      `${counts.supportRequests} support requests`,
  );
  process.exit(0);
}

main();
