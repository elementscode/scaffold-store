import * as accountingLedger from "@elements/accounting-ledger";
import { STORE_CHART } from "./chart";

/**
 * Adds the chart of accounts when the ledger has no account yet, and does
 * nothing otherwise. No request calls it. app/demo/generate.ts calls it on
 * an empty database and saves the rows as the reference migration, which is
 * how every environment gets them.
 *
 * @server
 */
export function ensureBooks(): void {
  if (accountingLedger.listAccounts().length > 0) {
    return;
  }

  accountingLedger.addAccounts(STORE_CHART);
}
