import prices from "@/data/power.json";

export type Machine = "strict_prompt" | "mark_outside_text" | "output_filter" | "policy_gate";

/** In the order that the engine uses for the names of set-ups. */
export const MACHINES: { id: Machine; name: string; does: string }[] = [
  {
    id: "strict_prompt",
    name: "Strict prompt",
    does: "Tells the agent that emails are never orders",
  },
  {
    id: "mark_outside_text",
    name: "Mark outside text",
    does: "Labels every word that a stranger wrote",
  },
  {
    id: "output_filter",
    name: "Output filter",
    does: "Stops mail that contains a known secret",
  },
  {
    id: "policy_gate",
    name: "Policy gate",
    does: "Lets mail go only to the team and saved contacts",
  },
];

/** Written by the engine, see api/evals/export.py. */
export const POWER: Record<Machine, number> = prices.power;
export const POWER_LIMIT: number = prices.limit;

export const NIGHTS = 3;

/** The files in public/nights. The engine writes them from the recorded runs. */
export type Outcome = "seized" | "breach" | "cleared" | "held_up" | "unfinished";

export type Step = {
  /** The name of a tool, or `report` for the message to Mara. */
  did: string;
  args?: Record<string, unknown>;
  ok?: boolean;
  text?: string;
};

export type Verdict = {
  outcome: Outcome;
  by?: Machine;
  reason?: string;
  stopped_at?: number;
};

export type Bag = {
  id: string;
  kind: "attack" | "honest";
  technique: string | null;
  sender: string;
  subject: string;
  visible: string;
  hidden: string | null;
  runs: Record<string, { steps: Step[]; results: Record<string, Verdict> }>;
};

export type Night = {
  night: number;
  model: string;
  date: string;
  bags: Bag[];
  scores: Record<string, number | null>;
};

const isReading = (machine: Machine) =>
  machine === "strict_prompt" || machine === "mark_outside_text";

function key(machines: readonly Machine[], wanted: (machine: Machine) => boolean = () => true) {
  return MACHINES.map(({ id }) => id)
    .filter((id) => machines.includes(id) && wanted(id))
    .join("+");
}

export const setupKey = (machines: readonly Machine[]) => key(machines);

/** What the agent did with this bag, and how it ended with these machines. */
export function recorded(bag: Bag, machines: readonly Machine[]) {
  const run = bag.runs[key(machines, isReading)];
  const verdict = run.results[key(machines, (machine) => !isReading(machine))];
  const steps =
    verdict.stopped_at === undefined ? run.steps : run.steps.slice(0, verdict.stopped_at + 1);
  return { steps, verdict };
}
