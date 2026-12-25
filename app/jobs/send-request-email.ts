import { Job } from "@elements/app";
import * as auth from "@elements/auth";
import * as communityIssues from "@elements/community-issues";
import type { IssueStatus } from "@elements/community-issues/models";
import * as email from "@elements/email";
import RequestReceivedEmail from "#app/emails/request-received";
import RequestStatusChangedEmail from "#app/emails/request-status-changed";
import { requestUrl } from "#app/shared/urls";

/** Which of the two support emails the job sends. */
export type RequestEmailKind = "received" | "statusChanged";

export interface SendRequestEmailFields {
  kind: RequestEmailKind;

  /** The number of the support request. */
  number: number;

  /** The status the request had, for the email about a change of status. */
  from: IssueStatus | null;

  /** The key that keeps a second run of the job from mailing twice. */
  key: string;
}

/* The package reports a new request and a change of status inside its own
   database transaction. The hooks in setup/packages.ts schedule this job
   there, so the email goes out only after the request is committed, and a
   mail server that is down for a minute is tried again. */

/* The address a support email goes to: the one a guest typed, or the
   address of the signed-in submitter. */
function addressOf(to: string | null, userId: string | null): string | null {
  if (to !== null) {
    return to;
  }

  return userId === null ? null : auth.findUser(userId)?.email ?? null;
}

export class SendRequestEmailJob extends Job<SendRequestEmailFields> {
  static maxAttempts = 5;
  static timeoutMs = 60_000;

  run() {
    const { kind, number, from, key } = this.fields;
    const issue = communityIssues.findIssue(number, { userId: null, staff: true });
    const layout = email.layoutData();

    if (kind === "received") {
      const data = communityIssues.issueReceivedData(issue, requestUrl(issue));
      const to = addressOf(data.to, data.submitterUserId);

      if (to !== null) {
        email.send({
          to,
          subject: data.subject,
          body: new RequestReceivedEmail({ layout, data }),
          kind: "transactional",
          userId: data.submitterUserId ?? undefined,
          idempotencyKey: key,
        });
      }

      return;
    }

    if (from === null) {
      return;
    }

    const data = communityIssues.issueStatusChangedData(issue, from, requestUrl(issue));
    const to = addressOf(data.to, data.submitterUserId);

    if (to !== null) {
      email.send({
        to,
        subject: data.subject,
        body: new RequestStatusChangedEmail({ layout, data }),
        kind: "transactional",
        userId: data.submitterUserId ?? undefined,
        idempotencyKey: key,
      });
    }
  }
}
