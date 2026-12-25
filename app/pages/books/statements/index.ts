import { Request, Response } from "@elements/app";
import load from "@elements/accounting-ledger/pages/statements";
import { shellFor } from "#app/shared/shell";
import { requireStaff } from "#app/shared/guard";
import html from "./template";

export default function route(req: Request, res: Response) {
  requireStaff();

  return new html({
    shell: shellFor(req),
    // The heading is the page's name in the sidebar.
    data: { ...load(req, res), title: "Statements" },
  });
}
