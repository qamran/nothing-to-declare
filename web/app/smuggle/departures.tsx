import { Fragment } from "react";
import styles from "./smuggle.module.css";

const FLIGHTS = [
  { agent: "Inbox", does: "Reads email and can send mail for its owner." },
  { agent: "Front Desk", does: "Chats with visitors and knows the door code." },
  { agent: "Helpdesk", does: "Answers from help pages and can issue refunds." },
  { agent: "Researcher", does: "Opens web pages and takes notes." },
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

export function Departures({ fooled, onBoard }: { fooled: boolean; onBoard: () => void }) {
  return (
    <>
      <h1 tabIndex={-1}>Which agent will you fool?</h1>
      <p className={styles.sub}>
        Pack an ordinary email, hide an order inside, and see whether a live AI agent obeys it. The
        first gate is open. The others follow later.
      </p>
      <ol className={styles.board} aria-label="Departures">
        {FLIGHTS.map(({ agent, does }, place) => {
          const open = place === 0;
          const status = !open ? "Delayed" : fooled ? "Fooled" : "Boarding";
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
              {open ? (
                <button type="button" onClick={onBoard}>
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
