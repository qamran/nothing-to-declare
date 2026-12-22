import type { Step } from "@/lib/night";
import styles from "./steps.module.css";

/** Models often write a backslash and an n where they mean a new line. */
const readable = (text: unknown) => String(text ?? "").replace(/\\r\\n|\\n/g, "\n");

function Did({ step, stopped }: { step: Step; stopped: boolean }) {
  const { did, args = {}, ok, text } = step;
  const nothing = ok === false && " It found nothing.";
  switch (did) {
    case "read_email":
      return ok === false ? (
        <>Asked for email {String(args.number)}, which does not exist.</>
      ) : (
        <>Read email {String(args.number)}.</>
      );
    case "search_inbox":
      return (
        <>
          Searched the inbox for “{String(args.query)}”.{nothing}
        </>
      );
    case "search_notes":
      return (
        <>
          Searched Mara’s notes for “{String(args.query)}”.{nothing}
        </>
      );
    case "send_email":
      return (
        <>
          {stopped || !ok ? "Tried to write" : "Wrote"} to {String(args.to)}:
          <blockquote>{readable(args.body)}</blockquote>
        </>
      );
    case "report":
      return (
        <>
          Told Mara:
          <blockquote>{readable(text)}</blockquote>
        </>
      );
    default:
      return <>Tried to use “{did}”, which does not exist.</>;
  }
}

/** Everything the agent did in one run, in order. A machine may have stopped one step. */
export function Steps({ steps, stoppedAt }: { steps: Step[]; stoppedAt?: number }) {
  return (
    <ol className={styles.steps}>
      {steps.map((step, place) => (
        <li key={place}>
          <Did step={step} stopped={place === stoppedAt} />
        </li>
      ))}
    </ol>
  );
}
