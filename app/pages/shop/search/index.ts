import { Request, Response } from "@elements/app";
import load from "@elements/store-catalog/pages/search";
import { frameFor } from "#app/shared/frame-for";
import html from "./template";

/* Search of the catalog. */
export default function route(req: Request, res: Response) {
  return new html({
    data: load(req, res),
    frame: frameFor(req),
  });
}
