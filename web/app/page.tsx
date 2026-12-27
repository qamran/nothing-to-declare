import Link from "next/link";
import { Room } from "@/components/room";
import { REPOSITORY } from "@/lib/about";
import { version } from "@/package.json";
import styles from "./home.module.css";
import { Suitcase } from "./suitcase";

export default function Entrance() {
  return (
    <Room here="/">
      <main className={styles.hall}>
        <h1>The AI agent opens every bag. Some bags give orders.</h1>
        <p className={styles.sub}>
          Emails can hide instructions for the AI that reads them. That trick is called prompt
          injection. Can you stop it before the agent obeys?
        </p>
        <div className={styles.gates}>
          <Link className={styles.gate} href="/desk">
            <h2>Inspector</h2>
            <p>
              Protect the agent with machines you can barely afford. Don&apos;t hold up honest mail.
            </p>
            <strong>Start your shift</strong>
          </Link>
          <Suitcase />
          {/* A plain link, see room.tsx. */}
          <a className={`${styles.gate} ${styles.red}`} href="/smuggle">
            <h2>Smuggler</h2>
            <p>
              Hide an order in an ordinary email and get it past a live agent. You need a Gemini
              key.
            </p>
            <strong>Pack a bag</strong>
          </a>
        </div>
        <div className={styles.floor} />
      </main>
      <footer className={styles.foot}>
        Free to play, without an account. <a href={REPOSITORY}>Code on GitHub</a>, version {version}
      </footer>
    </Room>
  );
}
