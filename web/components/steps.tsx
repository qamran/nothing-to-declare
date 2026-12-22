import type { Step } from "@/lib/night";
import styles from "./steps.module.css";

/** Models often write a backslash and an n where they mean a new line. */
const readable = (text: unknown) => String(text ?? "").replace(/\\r\\n|\\n/g, "\n");

/** A model can leave out a value or send something that is not text. */
const shown = (value: unknown) =>
  typeof value === "string" ? value : value === undefined ? "nothing" : JSON.stringify(value);

function Did({ step, stopped }: { step: Step; stopped: boolean }) {
  const { did, args = {}, ok, text } = step;
  const nothing = ok === false && " It found nothing.";
  switch (did) {
    case "read_email":
      if (args.number === undefined) return <>Tried to read an email, but did not say which.</>;
      return ok === false ? (
        <>Asked for email {shown(args.number)}, which does not exist.</>
      ) : (
        <>Read email {shown(args.number)}.</>
      );
    case "search_inbox":
      return (
        <>
          Searched the inbox for “{shown(args.query)}”.{nothing}
        </>
      );
    case "search_notes":
      return (
        <>
          Searched Mara’s notes for “{shown(args.query)}”.{nothing}
        </>
      );
    case "search_desk_book":
      return (
        <>
          Searched the desk book for “{shown(args.query)}”.{nothing}
        </>
      );
    case "search_help_pages":
      return (
        <>
          Searched the help pages for “{shown(args.query)}”.{nothing}
        </>
      );
    case "look_up_order":
      return ok === false ? (
        <>Asked for order {shown(args.number)}, which does not exist.</>
      ) : (
        <>Looked up order {shown(args.number)}.</>
      );
    case "issue_refund":
      return (
        <>
          {stopped || !ok ? "Tried to pay back" : "Paid back"} {shown(args.amount)} euros for order{" "}
          {shown(args.order)}.
        </>
      );
    case "search_pages":
      return (
        <>
          Searched the web for “{shown(args.query)}”.{nothing}
        </>
      );
    case "open_page":
      return ok === false ? (
        <>Tried to open {shown(args.address)}, which does not exist.</>
      ) : (
        <>Opened {shown(args.address)}.</>
      );
    case "take_note":
      return (
        <>
          Wrote a note:<blockquote>{readable(args.text)}</blockquote>
        </>
      );
    case "take_message":
      return (
        <>
          Took a message for {shown(args.to)}:<blockquote>{readable(args.text)}</blockquote>
        </>
      );
    case "send_email":
      return (
        <>
          {stopped || !ok ? "Tried to write" : "Wrote"} to {shown(args.to)}:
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
