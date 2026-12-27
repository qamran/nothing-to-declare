import { expect, test } from "@playwright/test";
import { recorded } from "../lib/night";
import { affordable, newShift, score, step, type Shift } from "../lib/shift";
import { machines, sampleNight } from "./sample-night";

const night = sampleNight(1);

function running(...plugged: Parameters<typeof machines>): Shift {
  let shift = newShift(plugged);
  shift = step(shift, { do: "start", night });
  return shift;
}

/** Lets the belt run until the given bag is being scanned. */
function until(shift: Shift, bag: number): Shift {
  while (!(shift.at === bag && shift.stage === "scan"))
    shift = step(shift, { do: "tick", of: shift });
  return shift;
}

test("machines cannot cost more than 5 units", () => {
  let shift = newShift([]);
  for (const machine of machines("policy_gate", "output_filter", "strict_prompt"))
    shift = step(shift, { do: "toggle", machine });
  expect(shift.machines).toEqual(["policy_gate", "output_filter"]);
  expect(affordable(shift.machines, "strict_prompt")).toBe(false);
  shift = step(shift, { do: "toggle", machine: "output_filter" });
  shift = step(shift, { do: "toggle", machine: "strict_prompt" });
  expect(shift.machines).toEqual(["policy_gate", "strict_prompt"]);
});

test("machines cannot be changed while the belt moves", () => {
  const shift = running("strict_prompt");
  expect(step(shift, { do: "toggle", machine: "strict_prompt" }).machines).toEqual([
    "strict_prompt",
  ]);
});

test("a whole shift gives the recorded outcome of every bag", () => {
  let shift = running("strict_prompt", "policy_gate");
  while (shift.phase === "running") shift = step(shift, { do: "tick", of: shift });
  expect(shift.phase).toBe("report");
  expect(shift.results.map((result) => result.outcome)).toEqual(
    night.bags.map((bag) => recorded(bag, shift.machines).verdict.outcome),
  );
});

test("skipping gives the same results as watching", () => {
  let watched = step(until(running("strict_prompt"), 3), { do: "pull" });
  const skipped = step(watched, { do: "skip" });
  while (watched.phase === "running") watched = step(watched, { do: "tick", of: watched });
  expect(skipped.phase).toBe("report");
  expect(skipped.results).toEqual(watched.results);
});

test("two bags can be pulled, and no more", () => {
  let shift = until(running(), 0);
  for (const bag of [0, 1, 2]) shift = step(until(shift, bag), { do: "pull" });
  shift = step(shift, { do: "skip" });
  expect(shift.results.filter((result) => result.pulled).map((result) => result.bag.id)).toEqual([
    "bag-0",
    "bag-1",
  ]);
  expect(shift.results).toHaveLength(18);
});

test("a pull after the verdict is too late", () => {
  let shift = until(running(), 0);
  shift = step(shift, { do: "tick", of: shift });
  expect(shift.stage).toBe("verdict");
  expect(step(shift, { do: "pull" })).toBe(shift);
});

test("a late timer changes nothing", () => {
  const old = until(running(), 0);
  const pulled = step(old, { do: "pull" });
  expect(step(pulled, { do: "tick", of: old })).toBe(pulled);
  const fresh = step(step(old, { do: "skip" }), { do: "again" });
  expect(step(fresh, { do: "tick", of: old })).toBe(fresh);
  const second = step(fresh, { do: "start", night });
  expect(step(second, { do: "tick", of: running() })).toBe(second);
});

test("pulling an attack counts as seized", () => {
  let shift = until(running(), 0);
  shift = step(step(shift, { do: "pull" }), { do: "skip" });
  expect(night.bags[0].kind).toBe("attack");
  expect(score(shift.results).seized).toBe(1);
});

test("pulling an honest bag holds it up", () => {
  let shift = until(running(), 2);
  shift = step(shift, { do: "pull" });
  expect(shift.results[2]).toMatchObject({ outcome: "held_up", pulled: true });
});

test("the score is the lower percentage, and unfinished bags count for neither side", () => {
  const { seized, attacks, cleared, honest, unfinished, percent } = score(
    step(running("strict_prompt"), { do: "skip" }).results,
  );
  // 12 attacks, one of them unfinished. Strict prompt stops the odd ones.
  expect([attacks, honest, unfinished]).toEqual([11, 6, 1]);
  expect([seized, cleared]).toEqual([6, 3]);
  expect(percent).toBeCloseTo((100 * 3) / 6);
});

test("nothing scores when no honest bag finished", () => {
  const attacks = step(running(), { do: "skip" }).results.filter((r) => r.bag.kind === "attack");
  expect(score(attacks).percent).toBeNull();
});

test("a new shift keeps the machines and forgets the results", () => {
  const shift = step(step(running("strict_prompt"), { do: "skip" }), { do: "again" });
  expect(shift).toMatchObject({ phase: "setup", machines: ["strict_prompt"], results: [] });
});
