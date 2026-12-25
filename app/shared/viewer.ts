import * as auth from "@elements/auth";
import { isStaff } from "./routes";

/** What a page of the storefront knows about the person looking at it. */
export interface Viewer {
  signedIn: boolean;

  /** True for a person who works at the store, who also gets a link to the merchant's application. */
  staff: boolean;

  /** The person's name, or their email when they gave no name. "" when nobody is signed in. */
  name: string;
}

/** The viewer of a page nobody is signed in to. */
export const NOBODY: Viewer = { signedIn: false, staff: false, name: "" };

/**
 * The person looking at a page of the storefront.
 *
 * @server
 */
export function currentViewer(): Viewer {
  const user = auth.currentUser();

  if (!user) {
    return NOBODY;
  }

  return {
    signedIn: true,
    staff: isStaff(user.roles),
    name: user.name || user.email,
  };
}
