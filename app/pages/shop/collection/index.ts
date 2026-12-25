import { Request, Response } from "@elements/app";
import load from "@elements/store-catalog/pages/collection";
import { frameFor } from "#app/shared/frame-for";
import html from "./template";

/* A collection: its products in a grid, with filters and a sort. */
export default function route(req: Request, res: Response) {
  return new html({
    data: load(req, res),
    frame: frameFor(req),
  });
}
