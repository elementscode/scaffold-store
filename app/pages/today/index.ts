import { Request, Response } from "@elements/app";
import { shellFor } from "#app/shared/shell";
import { requireStaff } from "#app/shared/guard";
import html from "./template";
import { loadToday } from "./today";

/* The first page of the merchant's application. It requires the staff role
   itself, as every page under /b does. */
export default function route(req: Request, res: Response) {
  requireStaff();

  return new html({
    shell: shellFor(req),
    data: loadToday(),
  });
}
