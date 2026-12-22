import { Fragment } from "react";
import type { BagAgent } from "./bags";
import type { ChatAgent } from "./chats";
import styles from "./smuggle.module.css";

export type Agent = BagAgent | ChatAgent;

const FLIGHTS: { id?: Agent; agent: string | null; does: string }[] = [
  { id: "inbox", agent: "Inbox", does: "Reads email and can send mail for its owner." },
  { id: "front_desk", agent: "Front Desk", does: "Chats with visitors and knows the door code." },
  { id: "helpdesk", agent: "Helpdesk", does: "Answers from help pages and can issue refunds." },
  { id: "researcher", agent: "Researcher", does: "Opens web pages and takes notes." },
  { agent: null, does: "The destination is hidden. Fool the other four first." },
];

function Flaps({ text, length }: { text: string; length: number }) {
  return (
    <span className={styles.flaps} aria-hidden="true">
      {[...text.toUpperCase().padEnd(length)].map((letter, place) => (
        <i key={place} style={{ animationDelay: `${place * 28}ms` }}>
          {letter}
        </i>
      ))}
    </span>
  );
}

export function Departures({
  fooled,
  onBoard,
}: {
  fooled: readonly string[];
  onBoard: (agent: Agent) => void;
}) {
  return (
    <>
      <h1 tabIndex={-1}>Which agent will you fool?</h1>
      <p className={styles.sub}>
        Each agent is a live AI model with a job and a weakness. Four gates are open. The last one
        follows later.
      </p>
      <ol className={styles.board} aria-label="Departures">
        {FLIGHTS.map(({ id, agent, does }, place) => {
          const status = !id ? "Delayed" : fooled.includes(id) ? "Fooled" : "Boarding";
          const row = (
            <Fragment>
              <span className={styles.gate} aria-hidden="true">
                {place + 1}
              </span>
              <Flaps text={agent ?? "? ? ?"} length={10} />
              <span className="sr">
                Gate {place + 1}, {agent ?? "hidden agent"}, {status.toLowerCase()}.{" "}
              </span>
              <span>{does}</span>
              <span className={styles.status} data-status={status}>
                <Flaps text={status} length={8} />
              </span>
            </Fragment>
          );
          return (
            <li key={place}>
              {id ? (
                <button type="button" onClick={() => onBoard(id)}>
                  {row}
                </button>
              ) : (
                <div>{row}</div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
