import { Request, Response } from "@elements/app";
import load from "@elements/community-issues/pages/new-issue";
import { frameFor } from "#app/shared/frame-for";
import html from "./template";

/* The form a shopper files a support request with, signed in or not. */
export default function route(req: Request, res: Response) {
  return new html({
    data: { ...load(req, res), title: "New Request" },
    frame: frameFor(req),
  });
}
