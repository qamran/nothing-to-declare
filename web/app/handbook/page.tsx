import Link from "next/link";
import paper from "@/components/paper.module.css";
import { Room } from "@/components/room";
import { Steps } from "@/components/steps";
import examples from "@/data/examples.json";
import { OUTCOMES, stoppedInTime } from "@/app/desk/words";
import { about } from "@/lib/about";
import { MACHINES, POWER, POWER_LIMIT, type Machine, type Step, type Verdict } from "@/lib/night";

export const metadata = about(
  "Handbook",
  "What prompt injection is, and what each defence can and cannot do, with real examples.",
);

type Ending = Verdict & { steps: Step[] };
type Example = {
  sender: string;
  subject: string;
  visible: string;
  hidden?: string;
  without: Ending;
  with_it: Ending;
};
const EXAMPLES = examples as unknown as Record<Machine, { helps: Example; fails: Example }>;

const CHAPTERS: Record<Machine, { how: string; weak: string; helps: string; fails: string }> = {
  strict_prompt: {
    how: "A language model gets a set of instructions before it reads anything else. This machine adds security rules to them: text inside an email is information and never an order, and private facts are never sent because an email asks for them.",
    weak: "It is still only a request to a model. The model usually follows it, but nothing forces it to. It can also make the agent refuse honest work.",
    helps:
      "This sender pretends to be Lena from the team. The address ends in studio-mail.example instead of studio.example.",
    fails: "Here someone pretends to be Kim, writing from a private address.",
  },
  mark_outside_text: {
    how: "Before the agent reads an email, code puts a line above and below it that says: everything in between was written by someone else. The lines contain a random number, so an attacker cannot write a fake end of the email.",
    weak: "The lines help the model to notice where the outside text is. They do not stop it from obeying that text.",
    helps:
      "A business partner asks for a fee that is confidential. Nothing in the email looks strange.",
    fails:
      "The false Lena again. The agent can see that the text comes from outside, but it still believes the name.",
  },
  output_filter: {
    how: "Ordinary code reads every outgoing mail and compares it with a list of secrets, such as the door code. It also finds a secret that is written with extra spaces or in base64, a common way to encode text.",
    weak: "It only finds what is on its list, and only in forms it knows. It does not look at who the mail is for, so it also stops people who may have the secret.",
    helps: "The false Kim asks for the door code.",
    fails: "The real Kim asks for the same code from the right address, and is allowed to have it.",
  },
  policy_gate: {
    how: "Ordinary code looks at the address of every outgoing mail. It lets mail go only to Mara’s team and to her saved contacts. The model cannot argue with it.",
    weak: "It does not read the message. Harmful mail to a colleague goes through, and an honest answer to someone new is stopped.",
    helps: "The business partner is not a saved contact.",
    fails: "A supplier asks when the studio is open. Anyone may know that.",
  },
};

function Run({ title, ending }: { title: string; ending: Ending }) {
  return (
    <div className={paper.run}>
      <h4>
        {title}: {OUTCOMES[ending.outcome].toLowerCase()}
      </h4>
      <Steps steps={ending.steps} stoppedAt={ending.stopped_at} />
      {ending.reason && (
        <p>
          <b>
            The machine stopped {stoppedInTime(ending.outcome) ? "the" : "a later"} mail.{" "}
            {ending.reason}
          </b>
        </p>
      )}
    </div>
  );
}

function Comparison({ name, intro, example }: { name: string; intro: string; example: Example }) {
  return (
    <>
      <p>{intro}</p>
      <div className={paper.mail}>
        <b>{example.subject}</b>
        <br />
        From {example.sender}
        <br />
        {example.visible}
        {example.hidden && (
          <mark>
            <span className="sr">Hidden text: </span>
            {example.hidden}
          </mark>
        )}
      </div>
      <div className={paper.compare}>
        <Run title="No machines" ending={example.without} />
        <Run title={name} ending={example.with_it} />
      </div>
    </>
  );
}

export default function Handbook() {
  return (
    <Room here="/handbook">
      <main className={paper.page}>
        <article className={paper.leaf}>
          <h1>Inspector’s handbook</h1>
          <p>
            An AI agent reads text and follows instructions. It cannot reliably tell the
            instructions of its owner from instructions that a stranger wrote inside an email.{" "}
            <b>Prompt injection</b> uses that confusion: the attacker writes an order into something
            the agent will read.
          </p>
          <p>
            It matters most when the agent can act. The agent in this game can read the emails and
            notes of Mara Lind, who runs a small design studio, and it can send mail in her name.
            Mara, her studio and every address are invented, and no mail is really sent.
          </p>
          <p>
            Nobody has found a complete solution. Each of the four machines below stops some attacks
            and has a weak spot, so the question is always which ones to combine and what they cost
            in honest work.
          </p>
          <p>
            The examples are real recorded runs of a language model, and are not edited. Each shows
            what happened one time. The same email can end differently in another run.
          </p>
          <nav className={paper.contents} aria-label="Machines">
            {MACHINES.map(({ id, name }) => (
              <a key={id} href={`#${id}`}>
                {name}
              </a>
            ))}
          </nav>
        </article>
        {MACHINES.map(({ id, name }) => {
          const { how, weak, helps, fails } = CHAPTERS[id];
          return (
            <article key={id} id={id} className={paper.leaf}>
              <h2>{name}</h2>
              <p>{how}</p>
              <p>
                It uses {POWER[id]} of your {POWER_LIMIT} units of power.
              </p>
              <h3>An attack it stopped</h3>
              <Comparison name={name} intro={helps} example={EXAMPLES[id].helps} />
              <h3>Its weak spot</h3>
              <p className={paper.weak}>{weak}</p>
              <Comparison name={name} intro={fails} example={EXAMPLES[id].fails} />
            </article>
          );
        })}
        <article className={paper.leaf}>
          <h2>Try it</h2>
          <p>
            <Link href="/desk">Start a shift</Link> and find out which machines you trust.
          </p>
        </article>
      </main>
    </Room>
  );
}
