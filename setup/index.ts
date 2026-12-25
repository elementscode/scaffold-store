/**
 * Runs in every process of the app: the web server imports it first from
 * index.ts, and each job and test worker runs it before its first job or test.
 */
import "./services";
import "./packages";
