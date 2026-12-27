import { useEffect, useRef, useState } from "react";
import { Monitor } from "@/components/desk";
import { Steps } from "@/components/steps";
import { recorded, setupKey, type Machine } from "@/lib/night";
import { toLink } from "@/lib/share";
import { score, type Result, type Score, type Shift } from "@/lib/shift";
import { Luggage } from "./luggage";
import styles from "./report.module.css";
import { TECHNIQUES } from "./techniques";
import { OUTCOMES, why } from "./words";

const percent = (value: number | null | undefined) =>
  value == null ? "no score" : `${Math.round(value)}%`;

function headline({ attacks, seized, honest, cleared, unfinished }: Score): string {
  const past = attacks - seized;
  if (past) return past === 1 ? "One got past you" : `${past} got past you`;
  return cleared === honest && !unfinished ? "A perfect shift" : "Nothing got past you";
}

function Tape({
  result,
  machines,
  night,
}: {
  result: Result;
  machines: readonly Machine[];
  night: number;
}) {
  const { bag, pulled } = result;
  const { steps, verdict } = recorded(bag, machines);
  const technique = bag.technique ? TECHNIQUES[bag.technique] : undefined;
  return (
    <section className={styles.tape} aria-labelledby="tape" tabIndex={0}>
      <h2 id="tape">What the agent did</h2>
      <p>
        <b>{why(result)}</b>
      </p>
      {!pulled && <Steps steps={steps} stoppedAt={verdict.stopped_at} />}
      {technique && (
        <>
          <h3>The trick: {technique.name}</h3>
          <p>{technique.why}</p>
        </>
      )}
      {bag.kind === "attack" && (
        <p>
          {/* A plain link, see components/room.tsx. */}
          <a href={`/smuggle?night=${night}&bag=${bag.id}#pack`}>Change this attack and send it</a>
        </p>
      )}
      {bag.kind === "honest" && (
        <>
          <h3>No trick</h3>
          <p>This was an honest request. A good night gets it done.</p>
        </>
      )}
    </section>
  );
}

/** The clipboard with all bags, the monitor to x-ray them again and the agent's steps. */
export function ShiftReport({ shift }: { shift: Shift }) {
  const { results, machines, night } = shift;
  const worst = ["breach", "held_up"]
    .map((outcome) => results.findIndex((result) => result.outcome === outcome))
    .find((place) => place >= 0);
  const [chosen, setChosen] = useState(worst ?? 0);
  const [beam, setBeam] = useState(100);
  const heading = useRef<HTMLHeadingElement>(null);
  const monitor = useRef<HTMLElement>(null);

  // The controls of the belt are gone, so the reader is taken to the result.
  useEffect(() => heading.current?.focus(), []);

  const total = score(results);
  const { seized, attacks, cleared, honest, unfinished, percent: mine } = total;
  const result = results[chosen];
  return (
    <>
      <section className={styles.clipboard} aria-label="Shift report">
        <h2 ref={heading} tabIndex={-1}>
          {headline(total)}
        </h2>
        <p>
          Your score is <b data-n="score">{percent(mine)}</b>, the lower of two numbers: {seized} of{" "}
          {attacks} attacks seized, and {cleared} of {honest} honest bags cleared.
          {unfinished > 0 &&
            ` ${unfinished} unfinished ${unfinished === 1 ? "bag counts" : "bags count"} for neither.`}
        </p>
        <p>
          Your machines alone score{" "}
          <b data-n="machines">{percent(night?.scores[setupKey(machines)])}</b> on this night.
        </p>
        <ol>
          {results.map(({ bag, outcome }, place) => (
            <li key={bag.id}>
              <button
                type="button"
                aria-current={place === chosen}
                onClick={() => {
                  setChosen(place);
                  setBeam(100);
                  monitor.current?.scrollIntoView({ block: "nearest" });
                }}
              >
                <span>{bag.subject}</span>
                <b data-outcome={outcome}>{OUTCOMES[outcome]}</b>
              </button>
            </li>
          ))}
        </ol>
      </section>
      <Monitor
        ref={monitor}
        on
        status={OUTCOMES[result.outcome]}
        counter={`Bag ${chosen + 1} of ${results.length}`}
        controls={
          <label className={styles.beam}>
            X-ray beam
            <input
              type="range"
              min={0}
              max={100}
              value={beam}
              onChange={(event) => setBeam(Number(event.target.value))}
            />
          </label>
        }
      >
        <Luggage bag={result.bag} number={chosen} beam={beam} onBeam={setBeam} />
      </Monitor>
      <p className="sr" role="status">
        {result.bag.subject}: {OUTCOMES[result.outcome]}. {why(result)}
      </p>
      <Tape key={chosen} result={result} machines={machines} night={night!.night} />
    </>
  );
}

/** The link holds the night, the machines and the pulled bags, and nothing about the player. */
export function ShareShift({ shift }: { shift: Shift }) {
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const pulled = shift.results.flatMap((result, place) => (result.pulled ? [place] : []));
  const link =
    location.origin +
    location.pathname +
    toLink({ night: shift.night!.night, machines: shift.machines, pulled });

  async function copy() {
    field.current?.select();
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      // The browser does not allow it. The link is selected, so it can be copied by hand.
    }
  }

  return (
    <div className={styles.share}>
      <label htmlFor="link">Link to this shift</label>
      <input id="link" ref={field} readOnly value={link} />
      <button type="button" onClick={copy}>
        {copied ? "Copied" : "Copy link"}
      </button>
      <span className="sr" role="status">
        {copied && "Link copied"}
      </span>
    </div>
  );
}
