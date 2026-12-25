import { SourceRecord, TransactionEffect, effectsOfSources } from "@elements/accounting-ledger";
import { AccountingLedgerAction } from "@elements/accounting-ledger/models";
import { mayLedger } from "#app/shared/guard";

/**
 * What the records of another package did to the books: the effect of each
 * transaction posted for them on the accounting equation, oldest first.
 * records name each with the source and sourceId wiring.ts posts it
 * with. Null for a person who may not read the ledger, and the page then
 * shows no Books panel.
 *
 * @server
 */
export function booksOf(records: SourceRecord[]): TransactionEffect[] | null {
  if (!mayLedger(AccountingLedgerAction.Read)) {
    return null;
  }

  return effectsOfSources(records);
}

/** The source records of an order: its sale, and each of its refunds. */
export function orderRecords(order: { id: string; refunds: { id: string }[] }): SourceRecord[] {
  return [
    { source: "store.order", sourceId: order.id },
    ...order.refunds.map((refund) => ({ source: "store.refund", sourceId: refund.id })),
  ];
}
