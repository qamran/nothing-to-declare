import type { Trouble } from "@/lib/live";

const TROUBLES: Record<Trouble, string> = {
  key: "Google did not accept this request. Most often the key is wrong. Google can also refuse a key without billing in some regions.",
  limit:
    "This key has reached a limit at Google. Wait a minute and try again. If the daily limit is used up, it works again tomorrow.",
  busy: "You have started many runs. Please wait a few minutes.",
  time: "The run took longer than 45 seconds, so we ended it. Try again.",
  model:
    "The model gave no answer. Google may be busy, or it may have refused a text that looks like an attack. Try again, or change your words.",
  connection: "The connection broke before the run ended. Try again.",
  refused: "The run could not be started. Try again in a few minutes.",
};

/** What went wrong, for the visitor. The server's own words come first. */
export const explain = (trouble: Trouble = "model", message?: string) =>
  message ?? TROUBLES[trouble];
