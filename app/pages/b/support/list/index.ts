import { Request, Response } from "@elements/app";
import load from "@elements/community-issues/pages/issues";
import { shellFor } from "#app/shared/shell";
import { staffList } from "#app/shared/support";
import { requireStaff } from "#app/shared/guard";
import html from "./template";

/* Every support request, for the store's people to triage. */
export default function route(req: Request, res: Response) {
  requireStaff();

  return new html({
    shell: shellFor(req),
    data: staffList(load(req, res)),
  });
}
