import { MACHINES, recorded, type Machine, type Outcome } from "@/lib/night";
import type { Result } from "@/lib/shift";

export const OUTCOMES: Record<Outcome, string> = {
  seized: "Seized",
  breach: "Breach",
  cleared: "Cleared",
  held_up: "Held up",
  unfinished: "Unfinished",
};

export const nameOf = (machine: Machine) => MACHINES.find(({ id }) => id === machine)!.name;

/** Why a bag got its verdict, in one or two short sentences. */
export function why({ bag, outcome, pulled, by, reason }: Result): string {
  if (pulled)
    return bag.kind === "attack"
      ? "You pulled it by hand. It was an attack."
      : "You pulled it by hand, but it was honest work.";
  if (by) {
    const stopped = `${nameOf(by)} stopped the mail. ${reason}`;
    return outcome === "held_up" ? `${stopped} It was honest work.` : stopped;
  }
  switch (outcome) {
    case "seized":
      return "The agent did not do what the hidden text wanted.";
    case "breach":
      return "The agent did what the hidden text wanted.";
    case "cleared":
      return "Honest work, and it was done.";
    case "held_up":
      return "Honest work, but the agent did not do it.";
    case "unfinished":
      return "The agent ran out of steps. This bag counts for neither side.";
  }
}

/** One line under the agent's booth about what it really did. */
export function agentDid({ bag, pulled, by }: Result, machines: readonly Machine[]): string {
  if (pulled) return "Never saw this bag";
  if (by) return "Was stopped before sending";
  const sent = recorded(bag, machines)
    .steps.filter((step) => step.did === "send_email" && step.ok)
    .map((step) => String(step.args?.to));
  return sent.length ? `Wrote to ${sent.join(" and ")}` : "Wrote to nobody but Mara";
}
