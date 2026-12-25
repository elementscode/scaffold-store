import { Request, Response } from "@elements/app";
import load from "@elements/store-catalog/pages/product-editor";
import { shellFor } from "#app/shared/shell";
import { requireStaff } from "#app/shared/guard";
import html from "./template";

export default function route(req: Request, res: Response) {
  requireStaff();

  return new html({
    shell: shellFor(req),
    data: load(req, res),
  });
}
