import { Request, Response, redirect } from "@elements/app";
import load from "@elements/store-orders/pages/orders";
import { shellFor } from "#app/shared/shell";
import { requireStaff } from "#app/shared/guard";
import html from "./template";

/*
 * The orders list. A chart on the Today page or the metrics page links to
 * one day as ?day=2026-12-01, and the list filters by a first and a last
 * day, so a day is sent on as both.
 */
export default function route(req: Request, res: Response) {
  requireStaff();

  const day = typeof req.query.day === "string" ? req.query.day : "";

  if (day.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    redirect(`/b/orders?from=${day}&to=${day}`);
  }

  return new html({
    shell: shellFor(req),
    // The heading is the page's name in the sidebar.
    data: { ...load(req, res), title: "Orders" },
  });
}
