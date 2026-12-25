import { Request, Response } from "@elements/app";
import load from "@elements/community-issues/pages/labels";
import { shellFor } from "#app/shared/shell";
import { requireStaff } from "#app/shared/guard";
import html from "./template";

/* The labels the store's people sort support requests with. */
export default function route(req: Request, res: Response) {
  requireStaff();

  return new html({
    shell: shellFor(req),
    data: { ...load(req, res), title: "Labels" },
  });
}
