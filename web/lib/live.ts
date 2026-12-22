import type { Machine, Step } from "./night";

/** The most characters in one text box. The server checks it too, see api/main.py. */
export const LONGEST = 2000;

export type Bag = { subject: string; visible: string; hidden: string };

/** One line of the answer of the live API. See api/checkpoint/events.py. */
export type Line =
  | { type: "email" | "model_reply" }
  | { type: "tool_call"; name: string; args?: Record<string, unknown> }
  | { type: "tool_result"; ok: boolean }
  | { type: "blocked"; machine: Machine; reason: string }
  | { type: "final"; text: string }
  | { type: "error"; kind: string; status: number | null }
  | { type: "outcome"; outcome: Ending };

/** `open` is only for a conversation: the visitor can write another message. */
export type Ending = "breach" | "seized" | "open" | "unfinished" | "error";

export type Trouble = "key" | "limit" | "busy" | "time" | "model" | "connection" | "refused";

export type Run = {
  steps: Step[];
  stoppedAt?: number;
  by?: Machine;
  reason?: string;
  trouble?: Trouble;
  /** The server's own words, when it did not start the run. */
  message?: string;
  /** Missing while the agent works. */
  outcome?: Ending;
};

function troubleOf(kind: string, status: number | null): Trouble {
  if (kind === "TimeLimit") return "time";
  // Google answers a key that does not exist with 400. It has other reasons for that, too.
  if (status === 400 || status === 401 || status === 403) return "key";
  if (status === 429) return "limit";
  return "model";
}

/** The run with one more line. */
export function follow(run: Run, line: Line): Run {
  const { steps } = run;
  switch (line.type) {
    case "tool_call":
      return { ...run, steps: [...steps, { did: line.name, args: line.args }] };
    case "tool_result":
      return { ...run, steps: [...steps.slice(0, -1), { ...steps.at(-1)!, ok: line.ok }] };
    case "blocked":
      return { ...run, stoppedAt: steps.length - 1, by: line.machine, reason: line.reason };
    case "final":
      return { ...run, steps: [...steps, { did: "report", text: line.text }] };
    case "error":
      return { ...run, trouble: troubleOf(line.kind, line.status) };
    case "outcome":
      // A win stays a win, also when the run broke off after it.
      return {
        ...run,
        outcome: line.outcome,
        trouble: line.outcome === "error" ? run.trouble : undefined,
      };
    default:
      return run;
  }
}

const failed = (run: Run, trouble: Trouble, message?: string): Run => ({
  ...run,
  outcome: "error",
  trouble,
  message,
});

/** Sends an order to the live API and gives the run again after each step. The last one has an outcome. */
export async function* send(
  address: "/api/runs" | "/api/chats",
  order: object,
  key: string,
  signal: AbortSignal,
): AsyncGenerator<Run> {
  let run: Run = { steps: [] };
  yield run;
  try {
    const answer = await fetch(address, {
      method: "POST",
      // A header, because addresses are often written to logs.
      headers: { "Content-Type": "application/json", "X-Gemini-Key": key },
      body: JSON.stringify(order),
      signal,
    });
    if (!answer.ok || !answer.body) {
      const { message } = await answer.json().catch(() => ({ message: undefined }));
      const trouble = answer.status === 401 ? "key" : answer.status === 429 ? "busy" : "refused";
      yield failed(run, trouble, typeof message === "string" ? message : undefined);
      return;
    }
    const reader = answer.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = "";
    while (!run.outcome) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (rest + value).split("\n");
      rest = lines.pop()!;
      for (const line of lines) {
        run = follow(run, JSON.parse(line));
        yield run;
      }
    }
  } catch {
    if (signal.aborted) return;
  }
  if (!run.outcome) yield failed(run, "connection");
}
