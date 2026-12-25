import type { Request } from "@elements/app";
import * as auth from "@elements/auth";
import * as accountingLedger from "@elements/accounting-ledger";
import type { CartFact, LineFact, OrderFact, StockFact } from "@elements/metrics-store/models";
import * as storeCart from "@elements/store-cart";
import type { ResolvedLine } from "@elements/store-cart/models";
import * as storeCatalog from "@elements/store-catalog";
import type { VariantSummary } from "@elements/store-catalog/models";
import * as storeInventory from "@elements/store-inventory";
import { OutOfStockError } from "@elements/store-inventory";
import type { VariantDescription } from "@elements/store-inventory/models";
import * as storeOrders from "@elements/store-orders";
import type { StoreOrdersHooks } from "@elements/store-orders";
import type {
  ConfirmedPayment,
  HookOrder,
  Order,
  OrderLineInput,
  PaymentUrls,
  Refund,
  RefundResult,
} from "@elements/store-orders/models";
import { localDay } from "./day";
import * as links from "./links";
import { CODES } from "./books/chart";
import * as payment from "./payment";
import type { PaymentOrder } from "./payment";

/*
 * The functions that connect the store's packages. No package imports
 * another: the catalog knows products, inventory knows counts, the cart
 * knows lines, orders know documents and the ledger knows entries. Each
 * function here answers one package's question by asking another package,
 * and setup/packages.ts passes them as hooks.
 */

/** The id of the signed-in user, or null. */
export function currentUserId(): string | null {
  return auth.currentUser()?.id ?? null;
}

/** The email of the signed-in user, or null. */
export function currentUserEmail(): string | null {
  return auth.currentUser()?.email ?? null;
}

/* "Round Dutch Oven, 5.5 qt / Moss", or the product's title alone when it has no options. */
function fullTitle(variant: VariantSummary): string {
  if (variant.variantTitle === "") {
    return variant.productTitle;
  }

  return `${variant.productTitle}, ${variant.variantTitle}`;
}

/* The address of a variant's photo, or null for a variant with none. The catalog keeps a photo's id and version, and the address is the store's. */
function photoUrlOf(variant: VariantSummary): string | null {
  if (variant.photoId === null || variant.photoVersion === null) {
    return null;
  }

  return links.photo(variant.photoId, variant.photoVersion);
}

/**
 * Inventory asks which variants a search means. The catalog knows the
 * titles, the option values and the SKUs, and searches them itself.
 */
export function findVariants(query: string): string[] {
  return storeCatalog.findVariantIds(query);
}

/** Inventory asks what a variant is called. The catalog knows. */
export function describeVariants(variantIds: string[]): VariantDescription[] {
  return storeCatalog.variantsById(variantIds).map((variant) => {
    return {
      variantId: variant.variantId,
      title: fullTitle(variant),
      sku: variant.sku,
      photoUrl: photoUrlOf(variant),
    };
  });
}

/**
 * The cart asks what its lines are, cost and look like today. The catalog
 * knows the title, price and photo, and inventory knows how many can be
 * bought. Where a line's product page and photo are is the store's to say. A variant of a product that is no longer on sale is left out, so
 * the cart drops its line.
 */
export function resolveLines(variantIds: string[]): ResolvedLine[] {
  const variants = storeCatalog.variantsById(variantIds).filter((variant) => variant.active);
  const available = storeInventory.available(variants.map((variant) => variant.variantId));

  return variants.map((variant) => {
    return {
      variantId: variant.variantId,
      title: variant.productTitle,
      variantTitle: variant.variantTitle,
      href: links.product(variant.handle),
      photoUrl: photoUrlOf(variant),
      photoWidth: variant.photoWidth,
      photoHeight: variant.photoHeight,
      photoAlt: variant.photoAlt ?? variant.productTitle,
      unitPriceCents: variant.priceCents,
      compareAtCents: variant.compareAtCents,
      available: available[variant.variantId] ?? 0,
      sku: variant.sku,
      weightGrams: variant.weightGrams,
    };
  });
}

/* The lines of a cart as an order copies them. A sold out line has a quantity of 0 and is left out. */
function orderLinesOf(cart: storeCart.Cart): OrderLineInput[] {
  return cart.lines
    .filter((line) => line.quantity > 0)
    .map((line) => {
      return {
        variantId: line.variantId,
        title: line.title,
        variantTitle: line.variantTitle,
        sku: line.sku,
        unitPriceCents: line.unitPriceCents,
        quantity: line.quantity,
      };
    });
}

/** Checkout asks what the shopper is buying. The cart of the request's cookie knows. */
export function cartLines(req: Request): OrderLineInput[] {
  return orderLinesOf(storeCart.cartOf(req));
}

/** The token of the request's cart, which the checkout page hands back to its rpc functions. */
export function cartToken(req: Request): string | null {
  // A signed-in shopper's cart belongs to their account, so a browser that
  // has no cart cookie yet still has a cart, and its token is the cart's.
  return storeCart.tokenOf(req) ?? storeCart.cartOf(req).token ?? null;
}

/** The same question from an rpc function, which has the cart's token and no request. */
export function cartLinesOfToken(token: string | null): OrderLineInput[] {
  return orderLinesOf(storeCart.readCart(token, currentUserId()));
}

/** An order as the payment sees it. */
export function paymentOrderOf(order: Order): PaymentOrder {
  return {
    id: order.id,
    number: order.number,
    token: order.token,
    email: order.email,
    currency: order.currency,
    lines: order.lines.map((line) => {
      return {
        name: line.title,
        description: line.variantTitle,
        unitCents: line.unitPriceCents,
        quantity: line.quantity,
      };
    }),
    shippingName: order.shippingRateName,
    shippingCents: order.shippingCents,
    taxCents: order.taxCents,
    totalCents: order.totalCents,
  };
}

/** An order was placed and is not paid yet: its units are held for the life of the payment. */
export function holdStock(order: Order): void {
  const lines = order.lines.map((line) => {
    return { variantId: line.variantId, quantity: line.quantity };
  });

  storeInventory.reserve(order.id, lines, { at: order.placedAt });
}

/** Orders ask to start a payment, and Stripe makes its payment page. */
export async function startPayment(order: Order, urls: PaymentUrls): Promise<{ url: string }> {
  return await payment.startPayment(paymentOrderOf(order), urls);
}

/**
 * Orders ask whether a payment was made, for the order the shopper came
 * back for. The answer is what Stripe recorded: the order, the amount and
 * the currency of the session, which the orders package compares with the
 * stored order before it records a payment.
 */
export async function confirmPayment(reference: string, order: Order): Promise<ConfirmedPayment> {
  return await payment.confirmPayment(reference, paymentOrderOf(order));
}

/**
 * Orders ask to send money back. A payment Stripe took is refunded at
 * Stripe. An order paid any other way, such as an order of the demo data,
 * has no money at Stripe, so its refund is only recorded, as the orders
 * package records one for a store with no payment hook.
 */
export async function refundPayment(order: Order, amountCents: number): Promise<RefundResult> {
  if (!order.vendorId) {
    throw new payment.PaymentError(`Order #${order.number} has no payment to refund.`);
  }

  if (order.vendor !== payment.STRIPE_VENDOR) {
    return { vendorId: "", amountCents, feeRefundedCents: 0 };
  }

  return await payment.refundPayment(order.vendorId, amountCents);
}

/** The three payment hooks of the orders package. */
export type PaymentHooks = Pick<StoreOrdersHooks, "startPayment" | "confirmPayment" | "refundPayment">;

/**
 * The payment hooks setup/packages.ts passes to the orders package: the
 * three Stripe functions for a store with a Stripe key, and none for a
 * store without one. With none the orders package uses its own test
 * payment, which pays an order on a development machine only: on a deploy
 * machine its checkout refuses and no order is paid. `stripe` is the
 * store's own answer unless a test passes one.
 *
 * @server
 */
export function paymentHooks(stripe: boolean = payment.usesStripe()): PaymentHooks {
  if (!stripe) {
    return {};
  }

  return { startPayment, confirmPayment, refundPayment };
}

/*
 * The cart a paid order was placed from is marked ordered, so the next
 * thing its shopper adds starts a new cart. order.cartToken is the token of
 * that cart, or null for an order placed from no cart, such as one of the
 * demo data. The cart is kept until the order is paid, so a shopper who
 * backs out of the payment page still has it. A cart the shopper has added
 * another product to since is left as it is.
 */
function finishCart(order: HookOrder): void {
  if (order.cartToken === null) {
    return;
  }

  const cart = storeCart.readCart(order.cartToken, order.userId);
  const ordered = new Set(order.lines.map((line) => line.variantId));

  if (cart.id !== null && cart.lines.every((line) => ordered.has(line.variantId))) {
    storeCart.markOrdered(cart.id);
  }
}

/*
 * The held units of an order become sold. A payment that arrives after the
 * hold ran out finds nothing held, so the units are held again and sold. If
 * someone else bought the last one in between, the order stays paid and the
 * shelf stays as it is: the merchant sees an order they cannot ship in full
 * and refunds the line.
 */
function sellStock(order: Order, at: Date): void {
  if (storeInventory.commit(order.id, { at }) > 0) {
    return;
  }

  try {
    holdStock(order);
    storeInventory.commit(order.id, { at });
  } catch (error) {
    if (!(error instanceof OutOfStockError)) {
      throw error;
    }
  }
}

/**
 * An order was paid. Its stock is sold, the sale is posted to the ledger
 * and its cart is marked ordered, in the same database transaction as the
 * payment, so a paid order always has its journal entry.
 */
export function orderPaid(order: HookOrder): void {
  const paidAt = order.paidAt ?? new Date();

  sellStock(order, paidAt);
  finishCart(order);

  accountingLedger.postPayment({
    source: "store.order",
    sourceId: order.id,
    postedOn: localDay(paidAt),
    memo: `Order #${order.number}`,
    grossCents: order.subtotalCents + order.shippingCents + order.taxCents,
    feeCents: order.processorFeeCents ?? 0,
    taxCents: order.taxCents,
    shippingCents: order.shippingCents,
    accounts: { shipping: CODES.shippingIncome },
  });
}

/** The parts of a refund's amount: goods, the tax on them and shipping. */
export interface RefundSplit {
  taxCents: number;
  shippingCents: number;
}

/**
 * What part of a refund is tax and what part is the shipping charge. A
 * refund of lines hands back the lines and their tax. A refund with no
 * lines hands back a share of everything, shipping included.
 */
export function splitRefund(
  order: { subtotalCents: number; shippingCents: number; taxCents: number; totalCents: number },
  refund: { amountCents: number; goodsCents: number | null },
): RefundSplit {
  if (refund.goodsCents !== null) {
    return { taxCents: Math.max(refund.amountCents - refund.goodsCents, 0), shippingCents: 0 };
  }

  const share = order.totalCents === 0 ? 0 : refund.amountCents / order.totalCents;

  return {
    taxCents: Math.round(order.taxCents * share),
    shippingCents: Math.round(order.shippingCents * share),
  };
}

/* What the refunded lines cost before tax, or null for a refund that names no line. */
function goodsOf(refund: Refund, order: Order): number | null {
  if (refund.lines.length === 0) {
    return null;
  }

  const cents = refund.lines.reduce((sum, each) => {
    const line = order.lines.find((candidate) => candidate.id === each.lineId);

    return sum + (line ? line.unitPriceCents * each.quantity : 0);
  }, 0);

  return Math.min(cents, refund.amountCents);
}

/* The units a refund puts back on the shelf: its lines, or every line of the order when it names none. */
function restockLines(refund: Refund, order: Order): { variantId: string; quantity: number }[] {
  const lines = refund.lines.length > 0
    ? refund.lines
    : order.lines.map((line) => ({ lineId: line.id, quantity: line.quantity }));

  return lines.flatMap((each) => {
    const line = order.lines.find((candidate) => candidate.id === each.lineId);

    return line && each.quantity > 0 ? [{ variantId: line.variantId, quantity: each.quantity }] : [];
  });
}

/** An order was refunded. The sale is reversed in the ledger, and the units go back on the shelf when the merchant said so. */
export function orderRefunded(refund: Refund, order: Order): void {
  const split = splitRefund(order, { amountCents: refund.amountCents, goodsCents: goodsOf(refund, order) });

  accountingLedger.postRefund({
    source: "store.refund",
    sourceId: refund.id,
    postedOn: localDay(refund.refundedAt),
    memo: `Refund, order #${order.number}`,
    amountCents: refund.amountCents,
    feeRefundedCents: refund.feeRefundedCents,
    taxCents: split.taxCents,
    shippingCents: split.shippingCents,
    accounts: { shipping: CODES.shippingIncome, refunds: CODES.refunds },
  });

  if (refund.restocked) {
    storeInventory.restock(order.id, restockLines(refund, order), {
      note: `Refund, order #${order.number}`,
      at: refund.refundedAt,
    });
  }
}

/** An unpaid order was canceled: its held units are let go. */
export function orderCanceled(order: Order): void {
  storeInventory.release(order.id);
}

/** Metrics ask for the paid orders of a range of days. */
export function orderFacts(fromDay: string, toDay: string): OrderFact[] {
  return storeOrders.orderFacts(fromDay, toDay).flatMap((order) => {
    if (!order.paidOn || order.canceled) {
      return [];
    }

    return [
      {
        id: order.id,
        day: order.paidOn,
        customerKey: order.email,
        totalCents: order.totalCents,
        subtotalCents: order.subtotalCents,
        shippingCents: order.shippingCents,
        taxCents: order.taxCents,
        refundedCents: order.refundedCents,
        firstDay: order.firstPaidOn ?? undefined,
      },
    ];
  });
}

/** Metrics ask for the lines of those orders, with the product each variant belongs to. */
export function lineFacts(fromDay: string, toDay: string): LineFact[] {
  const products = new Map(storeCatalog.allVariants().map((variant) => [variant.variantId, variant.productId]));

  return storeOrders.lineFacts(fromDay, toDay).map((line) => {
    return {
      orderId: line.orderId,
      day: line.day,
      variantId: line.variantId,
      productId: products.get(line.variantId) ?? line.variantId,
      productTitle: line.title,
      variantTitle: line.variantTitle,
      quantity: line.quantity,
      amountCents: line.amountCents,
    };
  });
}

/** Metrics ask how many carts were started and how many became orders. */
export function cartFacts(fromDay: string, toDay: string): CartFact[] {
  return storeCart.cartFacts(fromDay, toDay);
}

/** Metrics ask what is on the shelf. Inventory knows the counts and the catalog knows the names. */
export function stockFacts(): StockFact[] {
  const variants = new Map(storeCatalog.allVariants().map((variant) => [variant.variantId, variant]));

  return storeInventory.stockLevels().flatMap((level) => {
    const variant = variants.get(level.variantId);

    if (!variant) {
      return [];
    }

    return [
      {
        variantId: level.variantId,
        productId: variant.productId,
        productTitle: variant.productTitle,
        variantTitle: variant.variantTitle,
        sku: variant.sku,
        onHand: level.onHand,
        available: level.available,
        lowStockAt: level.lowStockAt,
      },
    ];
  });
}
