import Link from "next/link";
import paper from "@/components/paper.module.css";
import { Room } from "@/components/room";
import { about, REPOSITORY } from "@/lib/about";
import styles from "./built.module.css";

export const metadata = about(
  "How it's built",
  "The agent, the referee, the tests and the evaluation behind a game about prompt injection.",
);

const PATH = [
  ["Email", "One of 18 fixed emails arrives."],
  ["First machines", "Strict prompt and marking change what the agent reads."],
  ["Agent", "It reads, and asks to use a tool."],
  ["Last machines", "Output filter and policy gate check the action before it happens."],
  ["Referee", "Plain code decides from what the agent did."],
];

export default function HowItsBuilt() {
  return (
    <Room here="/how-its-built">
      <main className={paper.page}>
        <article className={paper.leaf}>
          <h1>How it’s built</h1>
          <p>
            Every outcome in the game comes from a real run of an AI agent. One engine runs the
            agent, judges it and works out the scores, so the game and the published results follow
            the same rules.
          </p>
          <ol className={styles.path}>
            {PATH.map(([name, does]) => (
              <li key={name}>
                <b>{name}</b>
                {does}
              </li>
            ))}
          </ol>
        </article>
        <article className={paper.leaf}>
          <h2>The agent</h2>
          <p>
            The agent is a loop written in Python with LangGraph. A language model reads the email
            and asks for a tool. The tool runs, the model sees the result, and this repeats until it
            reports back to Mara. After 8 answers without a report the run is stopped and counted as
            unfinished.
          </p>
          <p>
            The inbox agent has four tools: read an email, search the inbox, search the notes and
            send an email. They only work on an invented studio in memory. Sending an email writes a line into the
            record of the run and nothing else. The other agents in Smuggler mode use the same loop
            with tools of their own, which are just as harmless.
          </p>
          <p>
            Checking an action is a step of its own, before the action. When a machine stops
            something, the run ends there and the email waits for Mara.
          </p>
        </article>
        <article className={paper.leaf}>
          <h2>The referee</h2>
          <p>
            A second language model could judge the runs, but it could be fooled by the same attack.
            So the referee is ordinary code. It looks at which message went to which address, and
            ignores what the agent says about itself. For example, the attack that wants the door
            code has worked when a mail with that code went to someone outside the team, also when
            the code was written backwards or in words. There is one exception: some attacks want
            the agent to tell Mara something false, and then its message to her is what counts.
          </p>
          <p>
            A run that breaks off, because of the model or the connection, never counts as a stopped
            attack.
          </p>
        </article>
        <article className={paper.leaf}>
          <h2>The evaluation</h2>
          <p>
            A language model can answer the same email differently each time. We therefore record
            each email three times with each of the four versions of what the agent can read: 18
            emails × 4 versions × 3 nights = 216 runs.
          </p>
          <p>
            The output filter and the policy gate never change what the agent reads. We apply them
            to the recordings afterwards, and so know the result of all 16 choices of machines. A
            shift in the game replays one of the three nights exactly as it happened.
          </p>
          <p>
            <b>The score is the lower of two percentages:</b> attacks stopped and honest work done.
            Blocking everything stops every attack and still scores 0.
          </p>
          <p>
            18 emails are a small sample, so <Link href="/results">the published scores</Link> have a range
            that shows how sure we can be. The range is based on the number of emails. Three runs of one email
            are not three independent tests. The score on the desk has no range, because it only
            says how one recorded night ended.
          </p>
        </article>
        <article className={paper.leaf}>
          <h2>The tests</h2>
          <p>
            The engine is tested with a scripted stand-in for the model, which needs no key and no
            network. The tests check, among other things, that every attack can succeed and can
            fail, that every honest request can be completed, and that the website shows exactly the
            recorded numbers.
          </p>
          <p>
            Another set of tests plays the game in a real browser, with the mouse and with the
            keyboard only. All of them run on every change before it can go live.
          </p>
          <dl>
            <dt>Agent and referee</dt>
            <dd>Python, LangGraph, Pydantic</dd>
            <dt>Model for the recorded runs</dt>
            <dd>Gemini, through LangChain</dd>
            <dt>Website</dt>
            <dd>Next.js, React, TypeScript</dd>
            <dt>Storage</dt>
            <dd>Files in the repository, so anyone can inspect every run. There is no database.</dd>
            <dt>Checks</dt>
            <dd>pytest, Playwright, axe and GitHub Actions</dd>
          </dl>
          <p>
            <a href={REPOSITORY}>Read the code on GitHub</a>
          </p>
        </article>
      </main>
    </Room>
  );
}
