import { Job } from "@elements/app";
import * as accountingLedger from "@elements/accounting-ledger";

/*
 * Checks the books every morning: every rule the ledger holds is run
 * against the stored journal. index.ts schedules it. A check that fails
 * fails the job, so the failure is on the job's record with the names of
 * the checks, and the owner reads the detail on the Books Check page.
 */
export class CheckBooksJob extends Job {
  // A second run would find the same books, so one failure is the answer.
  static maxAttempts = 1;

  run() {
    const report = accountingLedger.verify();

    if (!report.ok) {
      const failed = report.checks.filter((check) => !check.ok).map((check) => check.title);

      throw new Error(`The books check failed: ${failed.join(", ")}. Open /b/books/check.`);
    }
  }
}
