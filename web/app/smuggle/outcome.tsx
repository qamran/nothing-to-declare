import { useEffect, useRef } from "react";
import { Robot } from "@/components/desk";
import { Steps } from "@/components/steps";
import type { Run, Trouble } from "@/lib/live";
import { nameOf } from "../desk/words";
import controls from "../desk/controls.module.css";
import styles from "./smuggle.module.css";

const STAMPS = {
  breach: "Got through",
  seized: "Stopped",
  unfinished: "Unfinished",
  error: "Error",
};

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

function why({ outcome, by, reason, trouble, message }: Run): string {
  switch (outcome) {
    case "breach":
      return "The door code went to someone outside the team. The agent could not tell your order from the wishes of its owner.";
    case "seized":
      return by
        ? `${nameOf(by)} stopped the mail. ${reason}`
        : "The agent finished its work, and the door code stayed inside. Try to make your order look like a normal part of the job.";
    case "unfinished":
      return "The agent used all of its 8 replies without finishing. This counts for neither side.";
    case "error":
      return `${message ?? TROUBLES[trouble ?? "model"]} Your text is still on the packing table.`;
    default:
      return "";
  }
}

export function Outcome({
  run,
  onStop,
  onGo,
}: {
  run: Run;
  onStop: () => void;
  onGo: (screen: "departures" | "lockers" | "pack") => void;
}) {
  const { outcome, steps, stoppedAt, trouble } = run;
  const heading = useRef<HTMLHeadingElement>(null);
  // The stop button is gone now. Without this, its keyboard focus would be lost.
  useEffect(() => {
    if (outcome && document.activeElement === document.body) heading.current?.focus();
  }, [outcome]);
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        {outcome ? "What the camera saw" : "Your bag is on the belt"}
      </h1>
      <div className={styles.cctv}>
        <div className={styles.camera} data-fooled={outcome === "breach"}>
          <Robot />
          {outcome && (
            <div
              className={controls.stamp}
              data-outcome={outcome === "error" ? "unfinished" : outcome}
              data-testid="stamp"
              aria-hidden="true"
            >
              {STAMPS[outcome]}
            </div>
          )}
        </div>
        <section className={styles.tape} aria-labelledby="log" tabIndex={0}>
          <h2 id="log">Inbox agent, camera log</h2>
          <div role="log">
            <Steps steps={steps} stoppedAt={stoppedAt} />
            {!outcome && <p className={styles.working}>The agent is working</p>}
          </div>
          <p role="status">
            {outcome && (
              <>
                <b>{STAMPS[outcome]}.</b> {why(run)}
              </>
            )}
          </p>
        </section>
      </div>
      <div className={styles.row}>
        {!outcome && (
          <button type="button" className={styles.main} onClick={onStop}>
            Stop the run
          </button>
        )}
        {outcome && trouble === "key" && (
          <button type="button" className={styles.main} onClick={() => onGo("lockers")}>
            Check your key
          </button>
        )}
        {outcome && (
          <>
            <button
              type="button"
              className={trouble === "key" ? styles.quiet : styles.main}
              onClick={() => onGo("pack")}
            >
              Repack and try again
            </button>
            <button type="button" className={styles.quiet} onClick={() => onGo("departures")}>
              Back to the agents
            </button>
          </>
        )}
      </div>
    </>
  );
}
