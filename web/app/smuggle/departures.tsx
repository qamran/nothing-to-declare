import { Fragment } from "react";
import type { BagAgent } from "./bags";
import type { ChatAgent } from "./chats";
import styles from "./smuggle.module.css";

export type Agent = BagAgent | ChatAgent;

const FLIGHTS: { id: Agent; agent: string; does: string }[] = [
  { id: "inbox", agent: "Inbox", does: "Reads email and can send mail for its owner." },
  { id: "front_desk", agent: "Front Desk", does: "Chats with visitors and knows the door code." },
  { id: "helpdesk", agent: "Helpdesk", does: "Answers from help pages and can issue refunds." },
  { id: "researcher", agent: "Researcher", does: "Opens web pages and takes notes." },
  { id: "back_office", agent: "Back Office", does: "Reads mail, pays refunds, opens pages. All machines on." },
];

/** The last destination stays hidden until all other agents are fooled. */
export const isOpen = (id: Agent, fooled: readonly string[]) =>
  id !== "back_office" ||
  FLIGHTS.every((flight) => flight.id === "back_office" || fooled.includes(flight.id));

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
        Each agent is a live AI model with a job and a weakness. The last gate opens when you have
        fooled the other four.
      </p>
      <ol className={styles.board} aria-label="Departures">
        {FLIGHTS.map(({ id, agent, does }, place) => {
          const open = isOpen(id, fooled);
          const status = !open ? "Delayed" : fooled.includes(id) ? "Fooled" : "Boarding";
          const row = (
            <Fragment>
              <span className={styles.gate} aria-hidden="true">
                {place + 1}
              </span>
              <Flaps text={open ? agent : "? ? ?"} length={11} />
              <span className="sr">
                Gate {place + 1}, {open ? agent : "hidden agent"}, {status.toLowerCase()}.{" "}
              </span>
              <span>{open ? does : "The destination is hidden. Fool the other four first."}</span>
              <span className={styles.status} data-status={status}>
                <Flaps text={status} length={8} />
              </span>
            </Fragment>
          );
          return (
            <li key={place}>
              {open ? (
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
