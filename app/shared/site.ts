import type { Request } from "@elements/app";

/** What the frame of every page needs from the request. */
export interface Shell {
  /** Whether the sidebar is open: the reader's last choice, kept in a cookie. */
  sidebarOpen: boolean;

  /** The name of the signed-in person, or "" on a page with nobody signed in. */
  userName: string;

  /** True for an owner, who also sees the books and the settings in the sidebar. */
  owner: boolean;
}

/**
 * The frame of a page for a request. The sidebar writes its state to the
 * sidebar_state cookie each time it is opened or collapsed, and the page is
 * rendered with that state, so the sidebar is the same on every page.
 */
export function shellOf(req: Request, userName: string = "", owner: boolean = false): Shell {
  const cookies = String(req.headers.cookie ?? "");
  const found = /(?:^|; )sidebar_state=(true|false)/.exec(cookies);

  return { sidebarOpen: found?.[1] !== "false", userName, owner };
}
