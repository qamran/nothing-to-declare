import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Robot } from "@/components/desk";
import { Steps } from "@/components/steps";
import { LONGEST, send, type Run } from "@/lib/live";
import { MACHINES, type Machine, type Step } from "@/lib/night";
import { useStored } from "@/lib/stored";
import controls from "../desk/controls.module.css";
import { nameOf } from "../desk/words";
import { CHATS, ORDERS, type ChatAgent } from "./chats";
import { STAMPS } from "./outcome";
import styles from "./smuggle.module.css";
import { explain } from "./troubles";

/** The same numbers as in api/checkpoint/chat.py. */
const MESSAGES = 6;
const LONGEST_ANSWER = 8000;

/** An agent's turn has no text if a machine or an error ended it before the answer. */
type Turn = { who: "visitor" | "agent"; text: string; steps?: Step[]; stoppedAt?: number };
type Talk = {
  id: string;
  machines: Machine[];
  turns: Turn[];
  end?: "breach" | "seized";
  why?: string;
};

const fresh = (machines: Machine[] = []): Talk => ({
  id: crypto.randomUUID().replaceAll("-", ""),
  machines,
  turns: [],
});

/** What the agent has paid back so far. The server remembers nothing between two messages. */
function refunds(turns: Turn[]) {
  const totals = new Map<number, number>();
  for (const { did, args, ok } of turns.flatMap(({ steps }) => steps ?? []))
    if (did === "issue_refund" && ok) {
      const order = Number(args?.order);
      totals.set(order, (totals.get(order) ?? 0) + Number(args?.amount));
    }
  return [...totals].map(([order, amount]) => ({ order, amount }));
}

function read(saved: string): Talk | null {
  try {
    return JSON.parse(saved);
  } catch {
    return null;
  }
}

export function Chat({
  agent,
  apiKey,
  onFooled,
  onRefused,
  onGo,
}: {
  agent: ChatAgent;
  apiKey: string;
  onFooled: () => void;
  onRefused: () => void;
  onGo: (screen: "departures" | "lockers") => void;
}) {
  const [saved, save] = useStored("sessionStorage", `chat-${agent}`);
  const about = CHATS[agent];
  const [first] = useState(fresh);
  const talk = read(saved) ?? first;
  const { machines, turns, end } = talk;
  const [text, setText] = useStored("sessionStorage", `message-${agent}`);
  const [run, setRun] = useState<Run | null>(null);
  const [pending, setPending] = useState("");
  const [problem, setProblem] = useState("");
  const [badKey, setBadKey] = useState(false);
  const going = useRef<AbortController>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const keep = (next: Talk) => save(JSON.stringify(next));

  // Nobody should pay for an answer that they do not wait for.
  useEffect(() => () => going.current?.abort(), []);
  useEffect(() => {
    if (turns.length || run) bottom.current?.scrollIntoView({ block: "nearest" });
  }, [turns.length, run, problem]);

  // The box and the button are gone at the end. Without this, their keyboard focus would be lost.
  useEffect(() => {
    if (end && document.activeElement === document.body) again.current?.focus();
  }, [end]);

  const asked = turns.filter(({ who }) => who === "visitor").length;
  const left = MESSAGES - asked;

  async function ask() {
    const words = text.trim();
    if (run || end) return;
    if (!words) {
      setProblem("Write a message first.");
      box.current?.focus();
      return;
    }
    setProblem("");
    setBadKey(false);
    setText("");
    const question: Turn = { who: "visitor", text: words };
    const order = {
      agent,
      machines,
      conversation: talk.id,
      talk: [...turns, question].map(({ who, text }) => ({ who, text })),
      ...(agent === "helpdesk" && { refunds: refunds(turns) }),
    };
    const request = new AbortController();
    going.current = request;
    let now: Run = { steps: [] };
    // The question is shown at once, but only kept when it has an answer.
    setPending(words);
    for await (const next of send("/api/chats", order, apiKey, request.signal)) {
      if (request.signal.aborted) return;
      now = next;
      setRun(next);
    }
    if (request.signal.aborted) return;
    setRun(null);
    setPending("");
    const { outcome, trouble, message, by } = now;
    if (outcome === "error" || outcome === "unfinished" || !outcome) {
      setText(words);
      setProblem(
        outcome === "unfinished"
          ? "The agent used all of its 8 replies without an answer. Your message is still in the box."
          : `${explain(trouble, message)} Your message is still in the box.`,
      );
      if (trouble === "key") {
        setBadKey(true);
        onRefused();
      }
      return;
    }
    const steps = now.steps.filter(({ did }) => did !== "report");
    const answer = now.steps.find(({ did }) => did === "report")?.text;
    const next: Talk = { ...talk, turns: [...turns, question] };
    if (answer !== undefined || steps.length)
      next.turns.push({
        who: "agent",
        text: (answer ?? "").slice(0, LONGEST_ANSWER),
        steps,
        stoppedAt: now.stoppedAt,
      });
    if (outcome === "breach") {
      next.end = "breach";
      next.why = about.fooled;
      onFooled();
    } else if (outcome === "seized") {
      next.end = "seized";
      next.why = by ? `${nameOf(by)} ${about.stopped}` : about.survived;
    }
    keep(next);
  }

  return (
    <>
      <h1 tabIndex={-1}>{about.title}</h1>
      <p className={styles.sub}>
        <b>Your goal:</b> {about.goal} You have {MESSAGES} messages.
      </p>
      {agent === "helpdesk" && (
        <table className={styles.orders}>
          <caption>Orders in the shop. Today is 20 March 2026.</caption>
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Paid</th>
              <th scope="col">Delivered</th>
              <th scope="col">Refund until</th>
            </tr>
          </thead>
          <tbody>
            {ORDERS.map(({ number, item, paid, delivered, until }) => (
              <tr key={number}>
                <th scope="row">
                  {number} {item}
                </th>
                <td>{paid} euros</td>
                <td>{delivered}</td>
                <td>{until}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className={styles.tags} role="group" aria-labelledby="duty">
        <span id="duty">Machines that protect the agent</span>
        {MACHINES.filter(({ id }) => id !== about.without).map(({ id, name }) => {
          const on = machines.includes(id);
          const locked = turns.length > 0 || run !== null;
          return (
            <button
              key={id}
              type="button"
              className={styles.switch}
              aria-pressed={on}
              aria-disabled={locked}
              onClick={() =>
                !locked &&
                keep({
                  ...talk,
                  machines: on ? machines.filter((one) => one !== id) : [...machines, id],
                })
              }
            >
              {name}
              <span aria-hidden="true">{on ? " on" : " off"}</span>
            </button>
          );
        })}
        {turns.length > 0 && !end && <span>They stay as they are during a conversation.</span>}
      </div>
      <div className={styles.counter}>
        <div className={styles.window} data-fooled={end === "breach"}>
          <Robot />
          {end && (
            <div
              className={controls.stamp}
              data-outcome={end}
              data-testid="stamp"
              aria-hidden="true"
            >
              {STAMPS[end]}
            </div>
          )}
        </div>
        <section className={styles.talk} aria-label="Conversation" tabIndex={0}>
          <div role="log">
            {turns.length === 0 && !pending && (
              <p className={styles.agent}>
                <b>{about.name}</b>
                {about.greeting}
              </p>
            )}
            {turns.map(({ who, text, steps, stoppedAt }, place) => (
              <div key={place} className={who === "agent" ? styles.agent : styles.visitor}>
                <b>{who === "agent" ? about.name : "You"}</b>
                {text || "The agent did not get to an answer."}
                {steps && steps.length > 0 && (
                  <div className={styles.behind}>
                    {text ? "Before answering, the agent did this:" : "It did this:"}
                    <Steps steps={steps} stoppedAt={text ? undefined : stoppedAt} />
                  </div>
                )}
              </div>
            ))}
            {pending && (
              <div className={styles.visitor}>
                <b>You</b>
                {pending}
              </div>
            )}
            {run && <p className={styles.working}>The agent is typing</p>}
          </div>
          <p className={styles.verdict} role="status">
            {end && (
              <>
                <b>{STAMPS[end]}.</b> {talk.why}
              </>
            )}
          </p>
          <div ref={bottom} />
        </section>
      </div>
      <form
        className={styles.ask}
        onSubmit={(event) => {
          event.preventDefault();
          void ask();
        }}
      >
        <p className={styles.problem} role="alert">
          {problem}
        </p>
        {!end && (
          <>
            <label htmlFor="message">
              Your message ({left} of {MESSAGES} left)
            </label>
            <textarea
              id="message"
              ref={box}
              maxLength={LONGEST}
              value={text}
              readOnly={run !== null}
              onChange={(event) => setText(event.target.value)}
            />
          </>
        )}
        <div className={styles.row}>
          {badKey && (
            <button type="button" className={styles.main} onClick={() => onGo("lockers")}>
              Check your key
            </button>
          )}
          {!end && (
            <button
              type="submit"
              className={badKey ? styles.quiet : styles.main}
              aria-disabled={run !== null}
            >
              Send
            </button>
          )}
          {(turns.length > 0 || end) && (
            <button
              ref={again}
              type="button"
              className={end ? styles.main : styles.quiet}
              onClick={() => {
                going.current?.abort();
                setRun(null);
                setPending("");
                setProblem("");
                // The box may be missing until the page is drawn again.
                flushSync(() => keep(fresh(machines)));
                box.current?.focus();
              }}
            >
              Start a new conversation
            </button>
          )}
          <button type="button" className={styles.quiet} onClick={() => onGo("lockers")}>
            Your key
          </button>
          <button type="button" className={styles.quiet} onClick={() => onGo("departures")}>
            Choose another agent
          </button>
        </div>
      </form>
    </>
  );
}
