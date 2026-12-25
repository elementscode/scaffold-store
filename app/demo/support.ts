import { db } from "@elements/app";
import * as communityIssues from "@elements/community-issues";
import { CloseReason, IssueStatus, LabelColor } from "@elements/community-issues/models";
import type { Viewer } from "@elements/community-issues/models";
import type { Order } from "@elements/store-orders/models";
import type { DemoPlan, PlanOrder } from "./plan";
import { DEMO_CUSTOMER_EMAIL } from "./users";

/*
 * The demo's support requests: about forty, filed over the last six weeks
 * of the history by people who ordered, each naming its order. They are
 * written through the tracker's own functions, so every status change and
 * assignment is on a request's timeline, and then each request's times are
 * moved back to when the plan says it happened. Which order a request is
 * about and where it stands come from the request's place in the list, so
 * the same plan gives the same requests.
 */

/** A label the store's people sort requests with. */
interface DemoLabel {
  name: string;
  color: LabelColor;
  description: string;
}

const LABELS: DemoLabel[] = [
  { name: "Shipping", color: LabelColor.Info, description: "Where an order is and when it arrives" },
  { name: "Damaged", color: LabelColor.Danger, description: "Something arrived chipped, cracked or broken" },
  { name: "Return", color: LabelColor.Warning, description: "Sending something back for a refund" },
  { name: "Order change", color: LabelColor.Accent, description: "A different address, size or color before it ships" },
  { name: "Product question", color: LabelColor.Neutral, description: "Care, sizes and what works on which stove" },
];

/** One kind of request: what the customer writes and what the store answers. */
interface Topic {
  label: string;
  title: (order: number) => string;
  body: (order: number) => string;
  reply: string;

  /** What the customer writes back, or "" when they do not. */
  answer: string;
}

const TOPICS: Topic[] = [
  {
    label: "Shipping",
    title: (order) => `Where is order #${order}?`,
    body: (order) => `Order #${order} was meant to arrive this week and the tracking page has not changed in three days.`,
    reply: "I checked with the carrier. The box left their depot this morning and should reach you in two days.",
    answer: "It arrived today. Thank you for checking.",
  },
  {
    label: "Damaged",
    title: (order) => `Chipped enamel on order #${order}`,
    body: (order) => `One piece from order #${order} has a chip on the rim, about the size of a pea. The box looked fine.`,
    reply: "I am sorry about that. Can you send a photo of the chip and the label on the box? We will replace the piece.",
    answer: "Photo sent to your support address. The label reads the same as the order number.",
  },
  {
    label: "Return",
    title: (order) => `Return a piece from order #${order}`,
    body: (order) => `I ordered the wrong size in order #${order}. It is unused and still in its box. How do I send it back?`,
    reply: "No problem. I have emailed a return label. The refund is made the day the box reaches us.",
    answer: "",
  },
  {
    label: "Order change",
    title: (order) => `Change the address on order #${order}`,
    body: (order) => `I moved last month and order #${order} has my old address. Can it go to the new one?`,
    reply: "It has not shipped, so I changed it. Please reply with the new address so I can confirm what I typed.",
    answer: "That is right. Thanks for catching it before it left.",
  },
  {
    label: "Product question",
    title: (order) => `Does the piece in order #${order} work on induction?`,
    body: (order) => `Before I open order #${order}: can the cast iron go on an induction hob and under a grill?`,
    reply: "Yes to both. Cast iron works on induction, and the enamel is safe under a grill up to 260 C.",
    answer: "",
  },
  {
    label: "Shipping",
    title: (order) => `Order #${order} marked delivered but not here`,
    body: (order) => `The carrier says order #${order} was delivered yesterday. Nothing is at my door or with the neighbors.`,
    reply: "I have opened a trace with the carrier. They answer within three working days, and I will write here when they do.",
    answer: "A neighbor two doors down had it. All good.",
  },
  {
    label: "Damaged",
    title: (order) => `Cracked lid in order #${order}`,
    body: (order) => `The lid in order #${order} arrived cracked through the handle. The pot itself is fine.`,
    reply: "A new lid ships tomorrow at no charge. You do not need to send the cracked one back.",
    answer: "",
  },
  {
    label: "Return",
    title: (order) => `Refund for order #${order} has not arrived`,
    body: (order) => `I sent back a piece from order #${order} two weeks ago and I do not see the refund on my card.`,
    reply: "The box reached us on Monday and the refund was made the same day. A bank can take five days to show it.",
    answer: "I see it now. Thank you.",
  },
];

/* Where the requests stand, oldest first. The oldest are closed or
   resolved and the newest are open or being worked on. */
const STATES: [IssueStatus, CloseReason | null][] = [
  ...Array.from({ length: 9 }, (): [IssueStatus, CloseReason | null] => [IssueStatus.Closed, CloseReason.Completed]),
  [IssueStatus.Closed, CloseReason.NotPlanned],
  [IssueStatus.Closed, CloseReason.Duplicate],
  [IssueStatus.Closed, CloseReason.NotPlanned],
  ...Array.from({ length: 9 }, (): [IssueStatus, CloseReason | null] => [IssueStatus.Resolved, null]),
  ...Array.from({ length: 5 }, (): [IssueStatus, CloseReason | null] => [IssueStatus.WaitingOnCustomer, null]),
  ...Array.from({ length: 6 }, (): [IssueStatus, CloseReason | null] => [IssueStatus.InProgress, null]),
  ...Array.from({ length: 8 }, (): [IssueStatus, CloseReason | null] => [IssueStatus.Open, null]),
];

/** How many days before the end of the history the first request was filed. */
const DAYS_BACK = 42;

const HOUR = 3600000;

/** The demo's people a request names. */
export interface SupportPeople {
  /** The demo customer, whose requests are filed under her account. */
  customerId: string | null;

  /** The store's people, who answer in turn. */
  staffIds: string[];
}

/* The orders the requests are about: the demo customer's, and one order
   every so often from the last weeks of the history, oldest first. */
function ordersAsked(plan: DemoPlan, count: number): PlanOrder[] {
  const end = plan.orders[plan.orders.length - 1].placedAt.getTime();
  const recent = plan.orders.filter((order) => order.placedAt.getTime() > end - (DAYS_BACK + 10) * 24 * HOUR);
  const hers = recent.filter((order) => order.customer.email === DEMO_CUSTOMER_EMAIL);
  const others = recent.filter((order) => order.customer.email !== DEMO_CUSTOMER_EMAIL);
  const step = Math.max(Math.floor(others.length / (count - hers.length)), 1);
  const picked = [...hers];

  for (let at = 0; picked.length < count && at < others.length; at += step) {
    picked.push(others[at]);
  }

  return picked.sort((a, b) => a.placedAt.getTime() - b.placedAt.getTime());
}

/* Moves a request and everything on its timeline back to when it
   happened: filed at one time, and each comment and change some hours
   after the one before. A closed request was closed by its last change. */
function moveBack(number: number, openedAt: Date, lastAt: Date, viewer: Viewer): void {
  const comments = communityIssues.listComments(number, viewer);
  const events = communityIssues.listEvents(number, viewer);

  const happened = [
    ...comments.map((comment) => ({ table: "comments", id: comment.id, at: comment.createdAt })),
    ...events.map((event) => ({ table: "events", id: event.id, at: event.createdAt })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());

  const gap = happened.length === 0 ? 0 : (lastAt.getTime() - openedAt.getTime()) / happened.length;

  happened.forEach((each, at) => {
    const time = new Date(openedAt.getTime() + gap * (at + 1));

    if (each.table === "comments") {
      db.query`
        update communityIssues.comments
        set createdAt = ${time}
        where id = ${each.id}
      `;
    } else {
      db.query`
        update communityIssues.events
        set createdAt = ${time}
        where id = ${each.id}
      `;
    }
  });

  const last = happened.length === 0 ? openedAt : lastAt;

  db.query`
    update communityIssues.issues
    set
      createdAt = ${openedAt},
      lastActivityAt = ${last},
      closedAt = case when closedAt is null then null else ${last}::timestamptz end
    where number = ${number}
  `;
}

/**
 * Writes the demo's labels and support requests. `placed` is the order
 * each planned order became, so a request names a real order number.
 *
 * @server
 */
export function writeSupport(plan: DemoPlan, placed: Map<PlanOrder, Order>, people: SupportPeople): number {
  const labelIds = new Map<string, string>();

  for (const label of LABELS) {
    labelIds.set(label.name, communityIssues.saveLabel(label).id);
  }

  const asked = ordersAsked(plan, STATES.length);
  const end = plan.orders[plan.orders.length - 1].placedAt.getTime();

  asked.forEach((planned, at) => {
    const order = placed.get(planned) as Order;
    const topic = TOPICS[at % TOPICS.length];
    const [status, closeReason] = STATES[at];
    const isDemoCustomer = planned.customer.email === DEMO_CUSTOMER_EMAIL && people.customerId !== null;
    const staffId = people.staffIds[at % people.staffIds.length];
    const staff: Viewer = { userId: staffId, staff: true };
    const customer: Viewer = { userId: isDemoCustomer ? people.customerId : null, staff: false };
    const by = isDemoCustomer ? {} : { name: planned.customer.name, email: planned.customer.email };

    const issue = communityIssues.openIssue({
      title: topic.title(order.number),
      body: topic.body(order.number),
      submitterUserId: customer.userId,
      submitterName: isDemoCustomer ? null : planned.customer.name,
      submitterEmail: isDemoCustomer ? null : planned.customer.email,
      labelIds: [labelIds.get(topic.label) as string],
    });

    // An open request is one nobody has picked up yet.
    if (status !== IssueStatus.Open) {
      communityIssues.assign(issue.number, staffId, staff);
      communityIssues.setStatus(issue.number, IssueStatus.InProgress, staff);
      communityIssues.commentOn(issue.number, topic.reply, staff);
    }

    const answered = status === IssueStatus.Resolved || status === IssueStatus.Closed;

    // The customer's reply is written as staff read it, because a guest
    // reads a private request only through the key in their own link.
    if (answered && topic.answer !== "") {
      communityIssues.commentOn(issue.number, topic.answer, isDemoCustomer ? customer : staff, by);
    }

    if (status !== IssueStatus.Open && status !== IssueStatus.InProgress) {
      communityIssues.setStatus(issue.number, status, staff, closeReason);
    }

    // The oldest request was filed DAYS_BACK days before the end, and the
    // newest a few hours before it. Each is a day or more after its order.
    const share = at / (asked.length - 1);
    const wanted = end - (1 - share) * DAYS_BACK * 24 * HOUR - 3 * HOUR;
    const openedAt = new Date(Math.max(wanted, Math.min(planned.placedAt.getTime() + 26 * HOUR, end - 2 * HOUR)));
    const lastAt = new Date(Math.min(openedAt.getTime() + (answered ? 52 : 7) * HOUR, end - HOUR / 2));

    moveBack(issue.number, openedAt, lastAt, staff);
  });

  return asked.length;
}
