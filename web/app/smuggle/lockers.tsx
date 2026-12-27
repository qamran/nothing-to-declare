import { useRef, useState } from "react";
import styles from "./smuggle.module.css";

/** The same check as on the server, see KEY in api/main.py. */
const KEY = /^[A-Za-z0-9_.-]{20,200}$/;

export function Lockers({
  saved,
  rejected,
  onSave,
  onStart,
  onRemove,
  onGo,
}: {
  saved: boolean;
  rejected: boolean;
  onSave: (key: string) => void;
  onStart: () => void;
  onRemove: () => void;
  onGo: (screen: "departures") => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState("");
  const message =
    problem ||
    (rejected
      ? "Google did not accept your last request. Check your key, or use another one."
      : "");
  const box = (
    <div className={styles.tag}>
      <label htmlFor="key">Gemini API key</label>
      <input
        id="key"
        ref={field}
        type="password"
        autoComplete="off"
        spellCheck={false}
        aria-describedby="key-problem"
        aria-invalid={message !== ""}
      />
    </div>
  );
  return (
    <>
      <h1 tabIndex={-1}>Leave your key at the lockers</h1>
      <p className={styles.sub}>
        Smuggler mode talks to a live AI model, Google&apos;s Gemini, so it needs your own API key.
        The inspector&apos;s desk never does.
      </p>
      <div className={styles.lockers}>
        <form
          className={styles.open}
          onSubmit={(event) => {
            event.preventDefault();
            if (saved && !rejected) return onStart();
            const key = field.current!.value.trim();
            if (KEY.test(key)) return onSave(key);
            setProblem(
              key
                ? "This does not look like a Gemini key. Copy it again from Google AI Studio."
                : "Paste your Gemini key first.",
            );
            field.current!.focus();
          }}
        >
          {saved && !rejected ? (
            <p className={styles.tag}>
              <b>Your key is in the locker.</b>
            </p>
          ) : (
            box
          )}
          <p id="key-problem" className={styles.problem} role="alert">
            {message}
          </p>
          <ul>
            <li>
              The key stays in this browser tab and goes when you close it. A copy of the tab, or a
              closed tab that you open again, can still have it. To be sure, remove it here first.
            </li>
            <li>
              For each run, your browser sends it to our server, which passes it to Google. It is
              never saved or logged.
            </li>
            <li>
              Use a key with a low spending limit. One run asks Gemini up to 8 times. Google may
              flag attack texts.
            </li>
            <li>
              <b>In the European Economic Area, Switzerland and the UK,</b> Google requires a key
              from a project with billing enabled.
            </li>
            <li>
              You can make a key in{" "}
              <a href="https://aistudio.google.com/apikey">Google AI Studio</a>.
            </li>
          </ul>
          <div className={styles.row}>
            <button type="submit" className={styles.main}>
              {saved && !rejected ? "Go on" : "Use this key"}
            </button>
            {saved && (
              <button
                type="button"
                className={styles.quiet}
                onClick={() => {
                  setProblem("");
                  onRemove();
                }}
              >
                Remove key
              </button>
            )}
            <button type="button" className={styles.quiet} onClick={() => onGo("departures")}>
              Back to the agents
            </button>
          </div>
        </form>
        {[12, 14, 21, 27, 33, 38].map((number) => (
          <div key={number} className={styles.locker} aria-hidden="true">
            {number}
          </div>
        ))}
      </div>
    </>
  );
}
