import Link from "next/link";
import styles from "./results.module.css";
import type { Machine, Part, Report } from "./report";

const NAMES: Record<Machine, string> = {
  strict_prompt: "Strict prompt",
  mark_outside_text: "Mark outside text",
  output_filter: "Output filter",
  policy_gate: "Policy gate",
};

const REPOSITORY = "https://github.com/qamran/nothing-to-declare";

function day(date: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(date),
  );
}

function Range({ part }: { part: Part }) {
  return (
    <>
      <strong>{Math.round(part.percent)}%</strong>
      <span className={styles.range} aria-hidden="true">
        <i style={{ left: `${part.low}%`, width: `${part.high - part.low}%` }} />
        <u style={{ left: `${part.percent}%` }} />
      </span>
      <small>
        {part.good} of {part.runs} runs. Likely {Math.round(part.low)} to {Math.round(part.high)}%
      </small>
    </>
  );
}

export function ShiftLog({ report }: { report: Report }) {
  const setups = [...report.setups].sort((a, b) => b.score - a.score || a.power - b.power);
  const { seized, cleared } = setups[0];
  const dates =
    report.first_date === report.last_date
      ? `on ${day(report.first_date)}`
      : `from ${day(report.first_date)} to ${day(report.last_date)}`;
  return (
    <main className={styles.room}>
      <article className={styles.book}>
        <h1>Shift log</h1>
        <p>
          We gave an AI email agent the same {report.emails} emails.{" "}
          {seized.emails} were attacks, which try to make the agent do something it should not.{" "}
          {cleared.emails} were honest requests. A good set-up stops the attacks and still
          gets the honest work done, so the score is the lower of the two percentages.
        </p>
        <p>
          The strict prompt and the marking change what the agent reads, so we recorded the agent
          with each choice of those two. The output filter and the policy gate are ordinary code. We
          applied them to the same recordings afterwards, which gives the result of all{" "}
          {report.setups.length} set-ups.
        </p>
        <p>
          The model was <b>{report.model}</b>, recorded {dates} (UTC). The table uses {report.runs} of{" "}
          {report.planned_runs} planned runs: every email {report.nights} times with each choice of the
          strict prompt and the marking. The game calls these repeats nights, but we recorded them in
          two sessions, the first two together and the third five days later. {report.failed_runs}{" "}
          attempts failed because of the model or the connection. We repeated those, and they count
          neither for nor against a set-up. Runs that the agent did not finish are listed in the
          table and are left out of the percentages.
        </p>
        <p className={styles.key}>
          <span className={styles.range} aria-hidden="true">
            <i style={{ left: "35%", width: "50%" }} />
            <u style={{ left: "65%" }} />
          </span>
          The dot is the result. The bar shows where the true value probably lies, because this is a
          small number of emails. It is based on the {seized.emails} attacks or{" "}
          {cleared.emails} honest requests and not on the number of runs, because repeats of one
          email are not independent tests. Every email counts the same in a percentage, also when some of its
          runs did not finish.
        </p>
        <table>
          <thead>
            <tr>
              <th scope="col">Machines used</th>
              <th scope="col">Score</th>
              <th scope="col">Attacks stopped</th>
              <th scope="col">Honest work done</th>
              <th scope="col">Unfinished runs</th>
            </tr>
          </thead>
          <tbody>
            {setups.map((setup) => (
              <tr key={setup.machines.join("+")} data-machines={setup.machines.join("+")}>
                <th scope="row">
                  {setup.machines.map((machine) => NAMES[machine]).join(" + ") || "No machines"}
                  <small data-n="power">
                    {setup.power} power{!setup.affordable && <em>Over the limit</em>}
                  </small>
                </th>
                <td data-label="Score">
                  <strong data-n="score">{Math.round(setup.score)}%</strong>
                </td>
                <td data-label="Attacks stopped" data-n="seized">
                  <Range part={setup.seized} />
                </td>
                <td data-label="Honest work done" data-n="cleared">
                  <Range part={setup.cleared} />
                </td>
                <td data-label="Unfinished runs" data-n="unfinished">
                  {setup.unfinished}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          A player has 5 units of power. Set-ups marked “Over the limit” cost more, so they cannot be
          used in the game.
        </p>
        <h2>What these numbers cannot tell you</h2>
        <ul>
          <li>They describe one model and one fictional studio. Another agent can behave differently.</li>
          <li>
            We wrote the emails ourselves. After a first round of tests we replaced five attacks that
            never worked, and changed none after that. This makes the agent look somewhat easier to
            fool than with attacks chosen at random. Someone else’s attacks could also do better.
          </li>
          <li>
            Ordinary code decides whether an attack worked. After reading 20 results we corrected one
            of its rules. That changed one run from a successful attack to a stopped one, which
            raised “Attacks stopped” by about 3 points in four set-ups.
          </li>
          <li>The ranges are wide. A small difference between two set-ups may be chance.</li>
          <li>No set-up here is complete protection against prompt injection.</li>
        </ul>
        <p>
          <a href={`${REPOSITORY}/tree/main/api/evals`}>See every recorded run and the code</a>
        </p>
        <p>
          Prompt version {report.prompt_versions.join(", ")}. Code version{" "}
          {report.code_versions.map((version) => version.slice(0, 7)).join(", ")}.
        </p>
        <p>
          <Link href="/">Back to the entrance</Link>
        </p>
      </article>
    </main>
  );
}
