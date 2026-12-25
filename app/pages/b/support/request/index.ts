import { Request, Response } from "@elements/app";
import load from "@elements/community-issues/pages/issue";
import { shellFor } from "#app/shared/shell";
import { requireStaff } from "#app/shared/guard";
import html from "./template";

/* One support request as the store's people see it, with its status, labels and assignee. */
export default function route(req: Request, res: Response) {
  requireStaff();

  return new html({
    shell: shellFor(req),
    data: load(req, res),
  });
}
