import { ON_SALE, PRODUCTS } from "./catalog";
import type { DemoProduct } from "./catalog";
import { DEMO_CUSTOMER_EMAIL } from "./users";

/*
 * Decides the demo's history: fourteen months of the store's orders, ending
 * on a given day. It reads no clock and no database, and every choice comes
 * from one seeded sequence of numbers, so the same last day gives the same
 * history. app/demo/data.ts writes the plan through the packages.
 */

/** A calendar day, "2026-12-22". */
export type Day = string;

/**
 * The day the demo's history is written for. The demo migration moves
 * every time from this day to the day it is applied, so this day is only
 * where the seasons of the history sit: it ends two days before a
 * Christmas, after the busiest weeks of the year.
 */
export const REFERENCE_DAY: Day = "2026-12-23";

/** How many months of history the demo has, counting the month of the last day. */
export const MONTHS = 14;

/** One thing a shopper can buy: a size and a color of a product. */
export interface PlanVariant {
  key: string;
  handle: string;
  title: string;
  size: string;
  color: string;
  priceCents: number;

  /** The list price of a variant that is on sale, or null. */
  compareAtCents: number | null;
  weightGrams: number;
}

export interface PlanAddress {
  name: string;
  line1: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
}

export interface PlanCustomer {
  email: string;
  name: string;
  address: PlanAddress;
}

export interface PlanLine {
  variantKey: string;
  quantity: number;
}

export interface PlanRefund {
  at: Date;

  /** The lines handed back, or none for a refund of the whole order. */
  lines: PlanLine[];
  reason: string;
  restock: boolean;
}

export interface PlanOrder {
  placedAt: Date;
  customer: PlanCustomer;
  lines: PlanLine[];

  /** What the lines come to at the plan's prices. */
  subtotalCents: number;
  shippingRate: string;

  /** When it shipped, or null for an order still waiting to ship. */
  shippedAt: Date | null;
  carrier: string;
  trackingNumber: string;
  refund: PlanRefund | null;
}

/** Stock arriving at the warehouse. */
export interface PlanReceipt {
  variantKey: string;
  at: Date;
  quantity: number;
}

/** Carts that were started on a day and never became an order. */
export interface PlanAbandoned {
  day: Day;
  carts: number;
}

export interface PlanShippingRate {
  name: string;
  countries: string[];
  minOrderCents: number;
  maxOrderCents: number | null;
  priceCents: number;
}

export interface PlanTaxRate {
  country: string;
  region: string;
  name: string;
  rateBasisPoints: number;
  appliesToShipping: boolean;
}

export interface DemoPlan {
  startDay: Day;
  lastDay: Day;
  variants: PlanVariant[];
  orders: PlanOrder[];
  receipts: PlanReceipt[];
  abandoned: PlanAbandoned[];
  shippingRates: PlanShippingRate[];
  taxRates: PlanTaxRate[];
}

/** Orders over this amount ship at no charge. */
export const NO_CHARGE_OVER_CENTS = 15000;

export const SHIPPING_RATES: PlanShippingRate[] = [
  { name: "Standard", countries: ["US"], minOrderCents: 0, maxOrderCents: NO_CHARGE_OVER_CENTS - 1, priceCents: 900 },
  { name: "Standard, orders over $150", countries: ["US"], minOrderCents: NO_CHARGE_OVER_CENTS, maxOrderCents: null, priceCents: 0 },
  { name: "Express, 2 days", countries: ["US"], minOrderCents: 0, maxOrderCents: null, priceCents: 2400 },
  { name: "Canada", countries: ["CA"], minOrderCents: 0, maxOrderCents: null, priceCents: 2900 },
];

/* The states where the store collects sales tax, with each state's own rate. */
export const TAX_RATES: PlanTaxRate[] = [
  { country: "US", region: "CA", name: "California sales tax", rateBasisPoints: 725, appliesToShipping: false },
  { country: "US", region: "NY", name: "New York sales tax", rateBasisPoints: 400, appliesToShipping: true },
  { country: "US", region: "TX", name: "Texas sales tax", rateBasisPoints: 625, appliesToShipping: true },
  { country: "US", region: "WA", name: "Washington sales tax", rateBasisPoints: 650, appliesToShipping: true },
  { country: "US", region: "IL", name: "Illinois sales tax", rateBasisPoints: 625, appliesToShipping: false },
  { country: "US", region: "MA", name: "Massachusetts sales tax", rateBasisPoints: 625, appliesToShipping: false },
  { country: "US", region: "CO", name: "Colorado sales tax", rateBasisPoints: 290, appliesToShipping: true },
  { country: "US", region: "PA", name: "Pennsylvania sales tax", rateBasisPoints: 600, appliesToShipping: true },
  { country: "US", region: "MN", name: "Minnesota sales tax", rateBasisPoints: 688, appliesToShipping: true },
  { country: "US", region: "OR", name: "Oregon, no sales tax", rateBasisPoints: 0, appliesToShipping: false },
];

/*
 * What the store sells in each month of its history, oldest first, in
 * dollars. It grows month over month, with a peak before the holidays and
 * the dip that follows it. The last entry is a whole December: the history
 * stops on the last day, so the month in progress has less.
 */
const MONTH_TARGETS = [78000, 106000, 72000, 77000, 89000, 98000, 110000, 119000, 128000, 141000, 156000, 178000, 232000, 286000];

const FIRST_NAMES = [
  "Ada", "Ben", "Carmen", "Dev", "Elena", "Felix", "Grace", "Hugo", "Iris", "Jonas", "Keiko", "Liam", "Maya", "Noah",
  "Olive", "Pablo", "Quinn", "Rosa", "Sam", "Tessa", "Uma", "Victor", "Wren", "Xavier", "Yara", "Zane", "Amara",
  "Boris", "Clara", "Dmitri", "Esme", "Frank", "Gia", "Henrik", "Imani", "Jules", "Kai", "Lena", "Marcus", "Nadia",
  "Omar", "Priya", "Rafael", "Sofia", "Theo", "Ursula", "Vera", "Wes", "Yusuf", "Zoe",
];

const LAST_NAMES = [
  "Abbott", "Barros", "Castellan", "Dunmore", "Eklund", "Farrow", "Galvez", "Hartwell", "Ibarra", "Jansen", "Kowalski",
  "Lindgren", "Marlowe", "Nakamura", "Okonkwo", "Petrov", "Quimby", "Ravensworth", "Sandoval", "Thackeray", "Ueda",
  "Valdivia", "Whitlock", "Yoon", "Zielinski", "Ashby", "Brandt", "Corliss", "Delacroix", "Everhart", "Fontaine",
  "Greaves", "Holloway", "Ivers", "Jaramillo", "Kessler", "Lombardi", "Moreau", "Novak", "Oyelaran",
];

const STREETS = ["Alder", "Birch", "Cedar", "Dogwood", "Elm", "Fir", "Garnet", "Hawthorn", "Juniper", "Larch", "Maple", "Orchard"];

/* A city, its state, a postal code in it, and how often an order goes there. */
const PLACES: [string, string, string, number][] = [
  ["Oakland", "CA", "94609", 9],
  ["San Diego", "CA", "92103", 6],
  ["Brooklyn", "NY", "11215", 9],
  ["Rochester", "NY", "14607", 3],
  ["Austin", "TX", "78704", 7],
  ["Seattle", "WA", "98103", 6],
  ["Chicago", "IL", "60647", 6],
  ["Somerville", "MA", "02144", 5],
  ["Denver", "CO", "80211", 5],
  ["Philadelphia", "PA", "19125", 5],
  ["Minneapolis", "MN", "55408", 4],
  ["Portland", "OR", "97214", 5],
  ["Asheville", "NC", "28801", 4],
  ["Madison", "WI", "53703", 3],
  ["Atlanta", "GA", "30307", 4],
  ["Burlington", "VT", "05401", 2],
  ["Santa Fe", "NM", "87501", 2],
  ["Ann Arbor", "MI", "48104", 3],
];

const EMAIL_DOMAINS = ["fernside.test", "larkmail.test", "postbox.test", "hillhouse.test", "quietmail.test"];

const REFUND_REASONS = [
  "Chipped enamel on arrival",
  "Ordered the wrong size",
  "A gift that was not needed",
  "Changed their mind",
  "Color did not match the kitchen",
];

/* A sequence of numbers from 0 up to 1 that is the same for the same seed. */
function sequence(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;

    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);

    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/* One of a list, where each item's chance is its weight. */
function weighted<T>(random: () => number, items: T[], weightOf: (item: T) => number): T {
  const total = items.reduce((sum, item) => sum + weightOf(item), 0);
  let mark = random() * total;

  for (const item of items) {
    mark -= weightOf(item);

    if (mark <= 0) {
      return item;
    }
  }

  return items[items.length - 1];
}

function dayOf(time: Date): Day {
  return time.toISOString().slice(0, 10);
}

function addDays(day: Day, count: number): Day {
  return dayOf(new Date(Date.parse(`${day}T12:00:00Z`) + count * 86400000));
}

/** The price of a variant after its product's markdown, in whole dollars. */
function salePrice(listCents: number, off: number): number {
  return Math.round((listCents * (1 - off)) / 100) * 100;
}

/** Every size and color of every product, with its price. */
export function planVariants(products: DemoProduct[] = PRODUCTS): PlanVariant[] {
  const variants: PlanVariant[] = [];

  for (const product of products) {
    const colors = product.colors.length > 0 ? product.colors.map((color) => color.name) : [""];
    const off = ON_SALE[product.handle] ?? 0;

    for (const size of product.sizes) {
      for (const color of colors) {
        const listCents = size.priceCents + (product.surcharge?.[color] ?? 0);

        variants.push({
          key: variantKey(product.handle, size.value, color),
          handle: product.handle,
          title: product.title,
          size: size.value,
          color,
          priceCents: off > 0 ? salePrice(listCents, off) : listCents,
          compareAtCents: off > 0 ? listCents : null,
          weightGrams: size.weightGrams,
        });
      }
    }
  }

  return variants;
}

/** The name a plan uses for one variant: "skillet|10 in|Moss". */
export function variantKey(handle: string, size: string, color: string): string {
  return `${handle}|${size}|${color}`;
}

/* The first day of the month `back` months before a day's month. */
function monthStart(day: Day, back: number): Day {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7)) - 1 - back;

  return dayOf(new Date(Date.UTC(year, month, 1, 12)));
}

function daysInMonth(start: Day): number {
  const year = Number(start.slice(0, 4));
  const month = Number(start.slice(5, 7));

  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/*
 * How busy a day is beside an average day of its month. Weekends are busier,
 * the week of Thanksgiving is the busiest of the year, and December sells
 * hard until the last day an order arrives before the 25th.
 */
function dayWeight(day: Day): number {
  const date = new Date(`${day}T12:00:00Z`);
  const weekday = date.getUTCDay();
  const month = date.getUTCMonth() + 1;
  const dayOfMonth = date.getUTCDate();
  let weight = weekday === 0 || weekday === 6 ? 1.18 : 1;

  if (month === 11 && dayOfMonth >= 24) {
    weight *= 2.3;
  }

  if (month === 12 && dayOfMonth <= 18) {
    weight *= 1.35;
  }

  if (month === 12 && dayOfMonth > 21) {
    weight *= 0.45;
  }

  return weight;
}

interface Builder {
  random: () => number;
  variants: PlanVariant[];
  byHandle: Map<string, PlanVariant[]>;
  customers: PlanCustomer[];
  taken: Set<string>;
}

function newCustomer(builder: Builder): PlanCustomer {
  const random = builder.random;
  let first = "";
  let last = "";
  let email = "";

  do {
    first = FIRST_NAMES[Math.floor(random() * FIRST_NAMES.length)];
    last = LAST_NAMES[Math.floor(random() * LAST_NAMES.length)];
    email = `${first}.${last}@${EMAIL_DOMAINS[Math.floor(random() * EMAIL_DOMAINS.length)]}`.toLowerCase();
  } while (builder.taken.has(email));

  builder.taken.add(email);

  const place = weighted(random, PLACES, (each) => each[3]);
  const street = STREETS[Math.floor(random() * STREETS.length)];

  const customer: PlanCustomer = {
    email,
    name: `${first} ${last}`,
    address: {
      name: `${first} ${last}`,
      line1: `${100 + Math.floor(random() * 4800)} ${street} Street`,
      city: place[0],
      region: place[1],
      postalCode: place[2],
      country: "US",
    },
  };

  builder.customers.push(customer);

  return customer;
}

/* A returning customer about three orders in ten, and a new one otherwise. */
function customerFor(builder: Builder): PlanCustomer {
  if (builder.customers.length > 40 && builder.random() < 0.3) {
    return builder.customers[Math.floor(builder.random() * builder.customers.length)];
  }

  return newCustomer(builder);
}

/* The middle size sells most, and the first colors of a product sell most. */
function variantOf(builder: Builder, product: DemoProduct): PlanVariant {
  const all = builder.byHandle.get(product.handle) as PlanVariant[];
  const sizes = product.sizes.length;
  const colors = Math.max(product.colors.length, 1);

  return weighted(builder.random, all, (variant) => {
    const sizeAt = product.sizes.findIndex((size) => size.value === variant.size);
    const colorAt = Math.max(product.colors.findIndex((color) => color.name === variant.color), 0);
    const sizeWeight = sizes === 3 && sizeAt === 1 ? 2 : 1;

    return sizeWeight * (1 + (colors - colorAt) / colors);
  });
}

function linesFor(builder: Builder, month: string): PlanLine[] {
  const random = builder.random;
  const onSale = PRODUCTS.filter((product) => !product.launched || product.launched <= month);
  const roll = random();
  const count = roll < 0.46 ? 1 : roll < 0.8 ? 2 : roll < 0.94 ? 3 : 4;
  const lines: PlanLine[] = [];

  for (let at = 0; at < count; at += 1) {
    const product = weighted(random, onSale, (each) => each.demand);
    const variant = variantOf(builder, product);
    const small = variant.priceCents < 8000;
    const quantity = small && random() < 0.22 ? 2 : 1;
    const same = lines.find((line) => line.variantKey === variant.key);

    if (same) {
      same.quantity += quantity;
    } else {
      lines.push({ variantKey: variant.key, quantity });
    }
  }

  return lines;
}

function subtotalOf(builder: Builder, lines: PlanLine[]): number {
  return lines.reduce((sum, line) => {
    const variant = builder.variants.find((each) => each.key === line.variantKey) as PlanVariant;

    return sum + variant.priceCents * line.quantity;
  }, 0);
}

function shippingFor(random: () => number, subtotalCents: number): string {
  if (random() < 0.07) {
    return "Express, 2 days";
  }

  return subtotalCents >= NO_CHARGE_OVER_CENTS ? "Standard, orders over $150" : "Standard";
}

function tracking(random: () => number, carrier: string): string {
  const digits = (count: number): string => {
    let text = "";

    for (let at = 0; at < count; at += 1) {
      text += Math.floor(random() * 10);
    }

    return text;
  };

  switch (carrier) {
    case "ups":
      return `1Z${digits(6)}03${digits(8)}`;

    case "fedex":
      return digits(12);

    default:
      return `9400${digits(18)}`;
  }
}

/* An order ships one or two days after it is placed, in the afternoon, and never on a Sunday. */
function shipTime(random: () => number, placedAt: Date): Date {
  const days = random() < 0.7 ? 1 : 2;
  const shipped = new Date(placedAt.getTime() + days * 86400000);

  shipped.setUTCHours(19 + Math.floor(random() * 4), Math.floor(random() * 60), 0, 0);

  if (shipped.getUTCDay() === 0) {
    shipped.setUTCDate(shipped.getUTCDate() + 1);
  }

  return shipped;
}

function refundFor(builder: Builder, order: PlanOrder, end: Date): PlanRefund | null {
  const random = builder.random;

  if (!order.shippedAt || random() > 0.021) {
    return null;
  }

  const at = new Date(order.shippedAt.getTime() + (4 + Math.floor(random() * 14)) * 86400000);

  if (at.getTime() > end.getTime()) {
    return null;
  }

  const whole = order.lines.length === 1 || random() < 0.4;
  const line = order.lines[Math.floor(random() * order.lines.length)];

  return {
    at,
    lines: whole ? [] : [{ variantKey: line.variantKey, quantity: 1 }],
    reason: REFUND_REASONS[Math.floor(random() * REFUND_REASONS.length)],
    restock: random() < 0.7,
  };
}

function orderAt(builder: Builder, placedAt: Date, customer: PlanCustomer, end: Date): PlanOrder {
  const random = builder.random;
  const lines = linesFor(builder, dayOf(placedAt).slice(0, 7));
  const subtotalCents = subtotalOf(builder, lines);
  const carrier = weighted(random, ["ups", "usps", "fedex"], (each) => (each === "ups" ? 5 : 2.5));
  const shipped = shipTime(random, placedAt);

  const order: PlanOrder = {
    placedAt,
    customer,
    lines,
    subtotalCents,
    shippingRate: shippingFor(random, subtotalCents),
    shippedAt: shipped.getTime() <= end.getTime() ? shipped : null,
    carrier,
    trackingNumber: tracking(random, carrier),
    refund: null,
  };

  order.refund = refundFor(builder, order, end);

  return order;
}

/* The demo customer, who signs in with one tap and finds a history of orders. */
function demoCustomer(): PlanCustomer {
  return {
    email: DEMO_CUSTOMER_EMAIL,
    name: "Nora Whitfield",
    address: {
      name: "Nora Whitfield",
      line1: "2418 Juniper Street",
      city: "Oakland",
      region: "CA",
      postalCode: "94609",
      country: "US",
    },
  };
}

/* How many days before the last day each of the demo customer's orders was placed. */
const DEMO_CUSTOMER_DAYS_AGO = [1, 9, 47, 118, 203, 290];

function ordersOfDay(builder: Builder, day: Day, targetCents: number, end: Date, nora: PlanCustomer): PlanOrder[] {
  const random = builder.random;
  const orders: PlanOrder[] = [];
  const daysAgo = Math.round((Date.parse(`${dayOf(end)}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86400000);
  let soldCents = 0;

  if (DEMO_CUSTOMER_DAYS_AGO.includes(daysAgo)) {
    orders.push(orderAt(builder, new Date(`${day}T17:42:00Z`), nora, end));
    soldCents += orders[0].subtotalCents;
  }

  while (soldCents < targetCents) {
    // Most orders are placed between eight in the morning and eleven at
    // night on the west coast, which is 16:00 to 07:00 UTC.
    const seconds = Math.floor((16 + random() * 15) * 3600) % 86400;
    const placedAt = new Date(Date.parse(`${day}T00:00:00Z`) + seconds * 1000);

    const order = orderAt(builder, placedAt, customerFor(builder), end);

    // An order after the end of the history is not placed. It still
    // counts toward the day's target, so the day ends.
    if (placedAt.getTime() <= end.getTime()) {
      orders.push(order);
    }

    soldCents += order.subtotalCents;
  }

  return orders.sort((a, b) => a.placedAt.getTime() - b.placedAt.getTime());
}

/* What each variant has left on the last day: most are well stocked, a
   few are low, and a few are sold out. */
function endingStock(random: () => number): number {
  const roll = random();

  if (roll < 0.03) {
    return 0;
  }

  if (roll < 0.12) {
    return 1 + Math.floor(random() * 4);
  }

  return 9 + Math.floor(random() * 70);
}

/*
 * Stock arrives on the first of each month: what that month will sell, and
 * in the first month also what is left at the end. So no order ever finds
 * a shelf empty, and the shelves end where endingStock put them. A refund
 * that puts a unit back on the shelf adds to that.
 */
function receiptsFor(builder: Builder, orders: PlanOrder[], startDay: Day): PlanReceipt[] {
  const sold = new Map<string, number>();

  for (const order of orders) {
    const month = dayOf(order.placedAt).slice(0, 7);

    for (const line of order.lines) {
      const key = `${line.variantKey}@${month}`;

      sold.set(key, (sold.get(key) ?? 0) + line.quantity);
    }
  }

  const receipts: PlanReceipt[] = [];

  for (const variant of builder.variants) {
    const left = endingStock(builder.random);

    for (let at = 0; at < MONTHS; at += 1) {
      const start = monthStart(startDay, -at);
      const quantity = (sold.get(`${variant.key}@${start.slice(0, 7)}`) ?? 0) + (at === 0 ? left : 0);

      if (quantity > 0) {
        receipts.push({ variantKey: variant.key, at: new Date(`${start}T00:00:00Z`), quantity });
      }
    }
  }

  return receipts.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/**
 * The demo's history, ending on a day. The last day is a whole day: the
 * demo migration leaves out what has not happened yet when it is applied.
 */
export function buildDemoPlan(lastDay: Day): DemoPlan {
  const variants = planVariants();
  const byHandle = new Map<string, PlanVariant[]>();

  for (const variant of variants) {
    byHandle.set(variant.handle, [...(byHandle.get(variant.handle) ?? []), variant]);
  }

  const builder: Builder = {
    random: sequence(20261222),
    variants,
    byHandle,
    customers: [],
    taken: new Set([DEMO_CUSTOMER_EMAIL]),
  };

  const startDay = monthStart(lastDay, MONTHS - 1);

  // The history stops late on the last day, so the newest orders are
  // waiting to ship.
  const end = new Date(`${lastDay}T23:30:00Z`);
  const nora = demoCustomer();
  const orders: PlanOrder[] = [];
  const abandoned: PlanAbandoned[] = [];

  for (let at = 0; at < MONTHS; at += 1) {
    const start = monthStart(lastDay, MONTHS - 1 - at);
    const days = daysInMonth(start);
    const weights = Array.from({ length: days }, (unused, offset) => dayWeight(addDays(start, offset)));
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);

    for (let offset = 0; offset < days; offset += 1) {
      const day = addDays(start, offset);

      if (day > lastDay) {
        break;
      }

      const targetCents = (MONTH_TARGETS[at] * 100 * weights[offset]) / totalWeight;
      const placed = ordersOfDay(builder, day, targetCents * (0.86 + builder.random() * 0.28), end, nora);

      orders.push(...placed);
      abandoned.push({ day, carts: Math.round(placed.length * (1.3 + builder.random() * 0.7)) });
    }
  }

  return {
    startDay,
    lastDay,
    variants,
    orders,
    receipts: receiptsFor(builder, orders, startDay),
    abandoned,
    shippingRates: SHIPPING_RATES,
    taxRates: TAX_RATES,
  };
}
