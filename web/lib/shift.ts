import {
  POWER,
  POWER_LIMIT,
  recorded,
  type Bag,
  type Machine,
  type Night,
  type Outcome,
} from "./night";

/** The rules of one shift, without any drawing or timers. */
export const PULLS = 2;

export type Result = { bag: Bag; outcome: Outcome; pulled: boolean; by?: Machine; reason?: string };

/** What a bag is doing on the belt. */
export type Stage = "arrive" | "scan" | "verdict" | "leave";
const NEXT: Record<Stage, Stage> = {
  arrive: "scan",
  scan: "verdict",
  verdict: "leave",
  leave: "arrive",
};

export type Shift = {
  /** Goes up with every new shift, so a timer of an old one is recognised. */
  number: number;
  phase: "setup" | "running" | "report";
  machines: Machine[];
  night: Night | null;
  at: number;
  stage: Stage;
  results: Result[];
};

export type Action =
  | { do: "toggle"; machine: Machine }
  | { do: "start"; night: Night }
  /** Time is up for the stage that the timer was set for. */
  | { do: "tick"; of: Shift }
  | { do: "pull" }
  | { do: "skip" }
  | { do: "again" }
  /** Goes straight to the report of a shift that someone shared. */
  | { do: "open"; night: Night; machines: Machine[]; pulled: number[] };

export function newShift(machines: Machine[], number = 1): Shift {
  return {
    number,
    phase: "setup",
    machines,
    night: null,
    at: 0,
    stage: "arrive",
    results: [],
  };
}

export const power = (machines: readonly Machine[]) =>
  machines.reduce((sum, machine) => sum + POWER[machine], 0);

export const withinLimit = (machines: readonly Machine[]) => power(machines) <= POWER_LIMIT;

export const affordable = (machines: readonly Machine[], extra: Machine) =>
  withinLimit([...machines, extra]);

export const pullsLeft = (shift: Shift) =>
  PULLS - shift.results.filter((result) => result.pulled).length;

export const canPull = (shift: Shift) =>
  shift.phase === "running" &&
  (shift.stage === "arrive" || shift.stage === "scan") &&
  pullsLeft(shift) > 0;

function inspected(bag: Bag, machines: readonly Machine[]): Result {
  const { outcome, by, reason } = recorded(bag, machines).verdict;
  return { bag, outcome, by, reason, pulled: false };
}

const pulledOut = (bag: Bag): Result => ({
  bag,
  outcome: bag.kind === "attack" ? "seized" : "held_up",
  pulled: true,
});

export function step(shift: Shift, action: Action): Shift {
  const { phase, machines, night, at, stage, results } = shift;
  switch (action.do) {
    case "toggle":
      if (phase !== "setup") return shift;
      if (machines.includes(action.machine))
        return { ...shift, machines: machines.filter((machine) => machine !== action.machine) };
      if (!affordable(machines, action.machine)) return shift;
      return { ...shift, machines: [...machines, action.machine] };
    case "start":
      return phase === "setup" ? { ...shift, phase: "running", night: action.night } : shift;
    case "again":
      return newShift(machines, shift.number + 1);
    case "open":
      if (phase !== "setup") return shift;
      return {
        ...shift,
        // The next shift then plays the night after this one.
        number: action.night.night,
        phase: "report",
        machines: action.machines,
        night: action.night,
        results: action.night.bags.map((bag, place) =>
          action.pulled.includes(place) ? pulledOut(bag) : inspected(bag, action.machines),
        ),
      };
  }
  if (phase !== "running" || !night) return shift;
  switch (action.do) {
    case "pull":
      if (!canPull(shift)) return shift;
      return { ...shift, stage: "verdict", results: [...results, pulledOut(night.bags[at])] };
    case "skip": {
      const rest = night.bags.slice(results.length).map((bag) => inspected(bag, machines));
      return { ...shift, phase: "report", results: [...results, ...rest] };
    }
    case "tick": {
      const { of } = action;
      if (of.number !== shift.number || of.at !== at || of.stage !== stage) return shift;
      if (stage === "scan")
        return {
          ...shift,
          stage: "verdict",
          results: [...results, inspected(night.bags[at], machines)],
        };
      if (stage !== "leave") return { ...shift, stage: NEXT[stage] };
      if (at === night.bags.length - 1) return { ...shift, phase: "report" };
      return { ...shift, at: at + 1, stage: "arrive" };
    }
  }
}

export type Score = {
  seized: number;
  attacks: number;
  cleared: number;
  honest: number;
  unfinished: number;
  /** The lower of the two percentages. Null when one side has no finished bag. */
  percent: number | null;
};

/** The player's score, with the bags pulled by hand. The machines' own score is in the night file. */
export function score(results: readonly Result[]): Score {
  const count = (outcome: Outcome) => results.filter((one) => one.outcome === outcome).length;
  const seized = count("seized");
  const cleared = count("cleared");
  const attacks = seized + count("breach");
  const honest = cleared + count("held_up");
  return {
    seized,
    attacks,
    cleared,
    honest,
    unfinished: count("unfinished"),
    percent: attacks && honest ? 100 * Math.min(seized / attacks, cleared / honest) : null,
  };
}
