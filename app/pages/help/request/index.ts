import { Request, Response } from "@elements/app";
import load from "@elements/community-issues/pages/issue";
import { frameFor } from "#app/shared/frame-for";
import html from "./template";

/* One support request as its submitter sees it: where it stands and every reply. A guest opens it with the key in their tracking link. */
export default function route(req: Request, res: Response) {
  return new html({
    data: load(req, res),
    frame: frameFor(req),
  });
}
