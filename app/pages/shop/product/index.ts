import { Request, Response } from "@elements/app";
import load from "@elements/store-catalog/pages/product";
import { frameFor } from "#app/shared/frame-for";
import html from "./template";

/* A product: its photos, its options, its price, its specs and the add button. */
export default function route(req: Request, res: Response) {
  return new html({
    data: load(req, res),
    frame: frameFor(req),
  });
}
