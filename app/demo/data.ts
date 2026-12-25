import * as auth from "@elements/auth";
import * as accountingLedger from "@elements/accounting-ledger";
import * as storeCart from "@elements/store-cart";
import * as storeCatalog from "@elements/store-catalog";
import { ProductStatus } from "@elements/store-catalog/models";
import type { Variant } from "@elements/store-catalog/models";
import * as storeInventory from "@elements/store-inventory";
import * as storeOrders from "@elements/store-orders";
import { Carrier } from "@elements/store-orders/models";
import type { Order, PaidResult } from "@elements/store-orders/models";
import { standardFeeCents } from "#app/shared/payment";
import { photosOf } from "./art/photos";
import { COLLECTIONS, PRODUCTS } from "./catalog";
import type { DemoProduct } from "./catalog";
import { SHIPPING_RATES, TAX_RATES, variantKey } from "./plan";
import type { DemoPlan, PlanOrder, PlanReceipt, PlanVariant } from "./plan";
import { writeSupport } from "./support";
import { DEMO_CUSTOMER_EMAIL, DEMO_USERS } from "./users";

/*
 * Writes the demo to the database. app/demo/catalog.ts is the product line
 * and app/demo/plan.ts decides every order. This file writes them through
 * the packages' own server functions, so every hook in setup/packages.ts
 * runs: a paid order sells its stock and posts to the ledger exactly as an
 * order placed in a browser does. app/demo/generate.ts calls it once and
 * saves the rows as a migration.
 */

/** The collection that holds every product, for the "Shop all" link. */
export const EVERYTHING = "all";

/*
 * "ROUDO-55QT-MOS" for the 5.5 qt Round Dutch Oven in Moss: three letters
 * of the product's first word and one of each word after it, the size, and
 * three letters of the color.
 */
export function skuOf(variant: PlanVariant): string {
  const words = variant.handle.split("-");
  const initials = words[0].slice(0, 3) + words.slice(1).map((word) => word.charAt(0)).join("");
  const size = variant.size.replace(/[^a-z0-9]/gi, "");
  const color = variant.color.replace(/[^a-z]/gi, "").slice(0, 3);

  return [initials, size, color].filter((part) => part !== "").join("-").toUpperCase();
}

/* The title the catalog gives a variant: its option values in order, "5.5 qt / Moss". */
function titleOf(variant: PlanVariant): string {
  return [variant.size, variant.color].filter((part) => part !== "").join(" / ");
}

/**
 * The shipping rates and the tax rates the store starts with. They are
 * reference rows: the reference migration gives them to every environment.
 *
 * @server
 */
export function ensureRates(): void {
  if (storeOrders.listShippingRates().length > 0) {
    return;
  }

  SHIPPING_RATES.forEach((rate, position) => storeOrders.saveShippingRate({ ...rate, position, active: true }));

  for (const rate of TAX_RATES) {
    storeOrders.saveTaxRate(rate);
  }
}

/* The options of a product as the catalog takes them: the size, then the color with its swatch. */
function optionsOf(product: DemoProduct): { name: string; values: { value: string; swatch?: string }[] }[] {
  const options = [];

  if (product.sizeOption !== "") {
    options.push({
      name: product.sizeOption,
      values: product.sizes.map((size) => ({ value: size.value })),
    });
  }

  if (product.colorOption !== "") {
    options.push({
      name: product.colorOption,
      values: product.colors.map((color) => ({ value: color.name, swatch: color.hex })),
    });
  }

  return options;
}

/* A product went on sale at the start of the demo, or on the first of the month it was launched. */
function launchOf(product: DemoProduct, plan: DemoPlan): Date {
  const day = product.launched ? `${product.launched}-01` : plan.startDay;

  return new Date(`${day}T07:00:00Z`);
}

function writePhotos(product: DemoProduct, productId: string): void {
  const options = storeCatalog.listOptions(productId);
  const colors = options.find((option) => option.name === product.colorOption);

  for (const photo of photosOf(product)) {
    const value = colors?.values.find((each) => each.value === photo.color);

    storeCatalog.addPhoto({
      productId,
      optionValueId: value?.id ?? null,
      contentType: "image/svg+xml",
      data: Buffer.from(photo.svg, "utf8"),
      alt: photo.alt,
      width: 1200,
      height: 1500,
    });
  }
}

/*
 * Writes the catalog and returns the id of each plan variant's row. A
 * product starts with one variant. Its options make one variant for each
 * size and color, and each is then given its own SKU, price and weight.
 */
function writeCatalog(plan: DemoPlan): Map<string, string> {
  const ids = new Map<string, string>();
  const productIds = new Map<string, string>();

  for (const product of PRODUCTS) {
    const saved = storeCatalog.saveProduct({
      title: product.title,
      handle: product.handle,
      description: product.description,
      // The store makes what it sells, so no product names another maker.
      vendor: null,
      productType: product.type,
      status: ProductStatus.Active,
      priceCents: product.sizes[0].priceCents,
      weightGrams: product.sizes[0].weightGrams,
      at: launchOf(product, plan),
    });

    const options = optionsOf(product);
    const variants: Variant[] = options.length > 0
      ? storeCatalog.setOptions(saved.id, options)
      : storeCatalog.listVariants(saved.id);

    for (const planned of plan.variants.filter((each) => each.handle === product.handle)) {
      const variant = variants.find((each) => each.title === titleOf(planned));

      if (!variant) {
        throw new Error(`The catalog made no variant "${titleOf(planned)}" of ${product.handle}.`);
      }

      storeCatalog.saveVariant({
        id: variant.id,
        sku: skuOf(planned),
        priceCents: planned.priceCents,
        compareAtCents: planned.compareAtCents,
        weightGrams: planned.weightGrams,
      });

      ids.set(planned.key, variant.id);
    }

    storeCatalog.setSpecs(saved.id, product.specs.map(([name, value]) => ({ name, value })));
    writePhotos(product, saved.id);
    productIds.set(product.handle, saved.id);
  }

  COLLECTIONS.forEach((collection, position) => {
    const saved = storeCatalog.saveCollection({ ...collection, position });
    const members = PRODUCTS.filter((product) => product.collections.includes(collection.handle));

    // The products that sell most come first, which is the order a
    // collection's page shows as "Featured".
    members.sort((a, b) => b.demand - a.demand);
    storeCatalog.setCollectionProducts(saved.id, members.map((product) => productIds.get(product.handle) as string));
  });

  const everything = storeCatalog.saveCollection({
    handle: EVERYTHING,
    title: "Everything",
    description: "The whole line: cast iron, stoneware, tools and linens.",
    position: COLLECTIONS.length,
  });

  const bySales = [...PRODUCTS].sort((a, b) => b.demand - a.demand);

  storeCatalog.setCollectionProducts(everything.id, bySales.map((product) => productIds.get(product.handle) as string));

  return ids;
}

/* One thing that happened, in the order it happened. */
interface Happening {
  at: Date;

  /** Ties are written in this order: stock arrives before an order of the same instant. */
  rank: number;
  run: () => void | Promise<void>;
}

interface Writer {
  plan: DemoPlan;
  variantIds: Map<string, string>;
  variants: Map<string, PlanVariant>;
  rateIds: Map<string, string>;
  demoUserId: string | null;

  /** The order each planned order became, once it is placed. */
  placed: Map<PlanOrder, Order>;

  /** What the payment processor holds and has not paid out, in cents. */
  clearingCents: number;
  payouts: number;
}

function receive(writer: Writer, receipt: PlanReceipt): void {
  storeInventory.receive(writer.variantIds.get(receipt.variantKey) as string, receipt.quantity, {
    note: "Delivery from the foundry",
    at: receipt.at,
  });
}

/**
 * The payment of an order of the demo's history, and of an order a test
 * pays: the order's whole total, with the fee a card payment costs at
 * Stripe's standard rate, so the books have processing fees. No money moved
 * and Stripe knows no such payment, so its vendor is "test", the vendor of
 * the orders package's own test payment, and its id is that payment's id.
 */
export function demoPaymentOf(order: Order, paidAt: Date = new Date()): PaidResult {
  return {
    paid: true,
    vendor: "test",
    vendorId: `test_${order.id}`,
    amountCents: order.totalCents,
    feeCents: standardFeeCents(order.totalCents),
    paidAt,
  };
}

/* Places a planned order and pays it a minute later, as a shopper at checkout does. */
function placeAndPay(writer: Writer, planned: PlanOrder): void {
  const isDemoCustomer = planned.customer.email === DEMO_CUSTOMER_EMAIL;
  const userId = isDemoCustomer ? writer.demoUserId : null;

  const lines = planned.lines.map((line) => {
    const variant = writer.variants.get(line.variantKey) as PlanVariant;

    return {
      variantId: writer.variantIds.get(line.variantKey) as string,
      title: variant.title,
      variantTitle: titleOf(variant),
      sku: skuOf(variant),
      unitPriceCents: variant.priceCents,
      quantity: line.quantity,
    };
  });

  storeCart.seedCart({
    userId,
    createdAt: new Date(planned.placedAt.getTime() - 9 * 60000),
    orderedAt: planned.placedAt,
    lines: lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
  });

  const order = storeOrders.placeOrder({
    userId,
    email: planned.customer.email,
    shipping: planned.customer.address,
    shippingRateId: writer.rateIds.get(planned.shippingRate) as string,
    lines,
    at: planned.placedAt,
  });

  const paidAt = new Date(planned.placedAt.getTime() + 60000);
  const payment = demoPaymentOf(order, paidAt);
  const paid = storeOrders.recordPayment(order.id, payment, paidAt, { notify: false });

  writer.placed.set(planned, paid);
  writer.clearingCents += order.totalCents - payment.feeCents;
}

function ship(writer: Writer, planned: PlanOrder): void {
  const order = writer.placed.get(planned) as Order;

  storeOrders.fulfill(order.id, {
    carrier: planned.carrier as Carrier,
    trackingNumber: planned.trackingNumber,
    shippedAt: planned.shippedAt as Date,
    notify: false,
  });
}

function giveBack(writer: Writer, planned: PlanOrder): void {
  const order = writer.placed.get(planned) as Order;
  const refund = planned.refund;

  if (!refund) {
    return;
  }

  const lines = refund.lines.map((each) => {
    const variantId = writer.variantIds.get(each.variantKey);
    const line = order.lines.find((candidate) => candidate.variantId === variantId);

    return { lineId: line?.id as string, quantity: each.quantity };
  });

  const made = storeOrders.refund(order.id, {
    lines: lines.length > 0 ? lines : undefined,
    reason: refund.reason,
    restock: refund.restock,
    at: refund.at,
  });

  writer.clearingCents -= made.amountCents - made.feeRefundedCents;
}

/* Every Monday the processor pays out what it held, less the last two days' sales, which it keeps a little longer. */
function payOut(writer: Writer, at: Date): void {
  const amountCents = Math.floor(writer.clearingCents * 0.9);

  if (amountCents <= 0) {
    return;
  }

  writer.payouts += 1;
  writer.clearingCents -= amountCents;

  accountingLedger.postPayout({
    source: "store.payout",
    sourceId: `demo-payout-${writer.payouts}`,
    postedOn: at.toISOString().slice(0, 10),
    memo: "Payout to checking",
    amountCents,
  });
}

function mondays(plan: DemoPlan): Date[] {
  const days: Date[] = [];
  const end = Date.parse(`${plan.lastDay}T23:00:00Z`);

  for (let time = Date.parse(`${plan.startDay}T15:00:00Z`); time <= end; time += 86400000) {
    if (new Date(time).getUTCDay() === 1) {
      days.push(new Date(time));
    }
  }

  return days;
}

/* Everything the plan says happened, oldest first. */
function happenings(writer: Writer): Happening[] {
  const all: Happening[] = [];

  for (const receipt of writer.plan.receipts) {
    all.push({ at: receipt.at, rank: 0, run: () => receive(writer, receipt) });
  }

  for (const planned of writer.plan.orders) {
    all.push({ at: planned.placedAt, rank: 1, run: () => placeAndPay(writer, planned) });

    if (planned.shippedAt) {
      all.push({ at: planned.shippedAt, rank: 2, run: () => ship(writer, planned) });
    }

    if (planned.refund) {
      all.push({ at: planned.refund.at, rank: 3, run: () => giveBack(writer, planned) });
    }
  }

  for (const monday of mondays(writer.plan)) {
    all.push({ at: monday, rank: 4, run: () => payOut(writer, monday) });
  }

  return all.sort((a, b) => a.at.getTime() - b.at.getTime() || a.rank - b.rank);
}

/* What the store spends in a month besides the processor's fee, from checking. */
function writeMonthCosts(plan: DemoPlan): void {
  const months = new Map<string, { cents: number; orders: number }>();

  for (const order of plan.orders) {
    const month = order.placedAt.toISOString().slice(0, 7);
    const sums = months.get(month) ?? { cents: 0, orders: 0 };

    sums.cents += order.subtotalCents;
    sums.orders += 1;
    months.set(month, sums);
  }

  for (const [month, sums] of months) {
    const lastOfMonth = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0));
    const lastDay = lastOfMonth.toISOString().slice(0, 10);
    const postedOn = lastDay > plan.lastDay ? plan.lastDay : lastDay;

    const costs = [
      { code: "5000", cents: Math.round(sums.cents * 0.41) },
      { code: "5200", cents: sums.orders * 740 },
      { code: "6400", cents: Math.round(sums.cents * 0.09) },
      { code: "6510", cents: 320000 },
      { code: "6100", cents: 42000 },
    ];

    const total = costs.reduce((sum, cost) => sum + cost.cents, 0);

    accountingLedger.post({
      postedOn,
      memo: `Costs of ${month}: goods, shipping, advertising, rent and software`,
      source: "demo.costs",
      sourceId: month,
      lines: [
        ...costs.map((cost) => ({ code: cost.code, debitCents: cost.cents, creditCents: 0 })),
        { code: "1010", debitCents: 0, creditCents: total },
      ],
    });
  }
}

/* Carts that were started and never ordered: one line each, spread over the day. */
function writeAbandonedCarts(writer: Writer): number {
  const keys = [...writer.variantIds.keys()];
  let count = 0;

  for (const day of writer.plan.abandoned) {
    for (let at = 0; at < day.carts; at += 1) {
      const minute = Math.floor((at + 0.5) * (1380 / day.carts));
      const key = keys[(count * 37 + at * 11) % keys.length];

      storeCart.seedCart({
        createdAt: new Date(Date.parse(`${day.day}T00:30:00Z`) + minute * 60000),
        orderedAt: null,
        lines: [{ variantId: writer.variantIds.get(key) as string, quantity: 1 }],
      });

      count += 1;
    }
  }

  return count;
}

/** What writeDemoStore wrote, for the line generate.ts prints. */
export interface DemoCounts {
  products: number;
  variants: number;
  orders: number;
  abandonedCarts: number;
  supportRequests: number;
}

/**
 * Writes the catalog, fourteen months of orders with their stock, shipments,
 * refunds and journal entries, the carts, the payouts and the support
 * requests.
 *
 * @server
 */
export async function writeDemoStore(plan: DemoPlan): Promise<DemoCounts> {
  const rates = storeOrders.listShippingRates();
  const demoUser = auth.findUserByEmail(DEMO_CUSTOMER_EMAIL);

  const writer: Writer = {
    plan,
    variantIds: writeCatalog(plan),
    variants: new Map(plan.variants.map((variant) => [variant.key, variant])),
    rateIds: new Map(rates.map((rate) => [rate.name, rate.id])),
    demoUserId: demoUser?.id ?? null,
    placed: new Map(),
    clearingCents: 0,
    payouts: 0,
  };

  accountingLedger.post({
    postedOn: plan.startDay,
    memo: "Opening balance: what the owner put in",
    source: "demo",
    sourceId: "opening",
    lines: [
      { code: "1010", debitCents: 12000000, creditCents: 0 },
      { code: "3000", debitCents: 0, creditCents: 12000000 },
    ],
  });

  const all = happenings(writer);

  for (let at = 0; at < all.length; at += 1) {
    await all[at].run();

    if (at % 2000 === 0) {
      console.log(`wrote ${at} of ${all.length}`);
    }
  }

  writeMonthCosts(plan);

  const staffIds = DEMO_USERS.filter((demo) => demo.roles.includes("staff")).flatMap((demo) => {
    const user = auth.findUserByEmail(demo.email);

    return user ? [user.id] : [];
  });

  const supportRequests = writeSupport(plan, writer.placed, { customerId: writer.demoUserId, staffIds });

  return {
    products: PRODUCTS.length,
    variants: plan.variants.length,
    orders: plan.orders.length,
    abandonedCarts: writeAbandonedCarts(writer),
    supportRequests,
  };
}

/** The key a test or a page uses to find a plan variant's row. */
export { variantKey };
