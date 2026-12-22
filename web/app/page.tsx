import { version } from "@/package.json";
import styles from "./home.module.css";

export default function Home() {
  return (
    <main className={styles.home}>
      <svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
        <path d="M29 3h42l26 26v42L71 97H29L3 71V29z" fill="#fff" />
        <path d="M27 41h46v34H27zM40 41v-9h20v9" fill="none" stroke="#00704a" strokeWidth="7" />
      </svg>
      <h1>Nothing to Declare</h1>
      <p>Can you stop a prompt injection before the AI agent obeys it?</p>
      <p>The checkpoint is still being built.</p>
      <a href="https://github.com/qamran/nothing-to-declare">Follow the work on GitHub</a>
      <small>v{version}</small>
    </main>
  );
}
