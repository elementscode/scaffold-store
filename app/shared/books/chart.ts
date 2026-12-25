import { AccountKind } from "@elements/accounting-ledger/models";
import type { NewAccount } from "@elements/accounting-ledger/models";

/** The account codes the store posts to when an order is paid or refunded. */
export const CODES = {
  processorClearing: "1050",
  salesTaxPayable: "2200",
  sales: "4000",
  shippingIncome: "4100",
  refunds: "4900",
  processingFees: "5100",
} as const;

/**
 * The chart of accounts of a store that sells its own goods online and is
 * paid through a payment processor. The reference migration adds it to
 * every environment. Accounts are renamed and added on the accounts page.
 */
export const STORE_CHART: NewAccount[] = [
  { code: "1010", name: "Checking", kind: AccountKind.Asset },
  { code: "1050", name: "Payment Processor Clearing", kind: AccountKind.Asset },
  { code: "1200", name: "Inventory", kind: AccountKind.Asset },
  { code: "1500", name: "Equipment", kind: AccountKind.Asset },
  { code: "2000", name: "Accounts Payable", kind: AccountKind.Liability },
  { code: "2200", name: "Sales Tax Payable", kind: AccountKind.Liability },
  { code: "3000", name: "Owner's Equity", kind: AccountKind.Equity },
  { code: "3900", name: "Retained Earnings", kind: AccountKind.Equity },
  { code: "4000", name: "Sales", kind: AccountKind.Income },
  { code: "4100", name: "Shipping Income", kind: AccountKind.Income },
  { code: "4900", name: "Refunds and Returns", kind: AccountKind.Income },
  { code: "5000", name: "Cost of Goods Sold", kind: AccountKind.Cogs },
  { code: "5100", name: "Payment Processing Fees", kind: AccountKind.Cogs },
  { code: "5200", name: "Shipping and Packaging", kind: AccountKind.Cogs },
  { code: "6100", name: "Software Subscriptions", kind: AccountKind.Expense },
  { code: "6400", name: "Advertising and Marketing", kind: AccountKind.Expense },
  { code: "6510", name: "Rent", kind: AccountKind.Expense },
  { code: "6990", name: "Uncategorized Expense", kind: AccountKind.Expense },
];
