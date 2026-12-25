import { Request, Response } from "@elements/app";
import { frameFor } from "#app/shared/frame-for";
import { loadHome } from "./home";
import html from "./template";

export default function route(req: Request, res: Response) {
  return new html({
    data: loadHome(),
    frame: frameFor(req),
  });
}
