import { Request, Response } from "@elements/app";
import load from "@elements/community-issues/pages/my-issues";
import { frameFor } from "#app/shared/frame-for";
import html from "./template";

/* The signed-in customer's own support requests, open and closed. */
export default function route(req: Request, res: Response) {
  return new html({
    data: { ...load(req, res), title: "My Requests" },
    frame: frameFor(req),
  });
}
