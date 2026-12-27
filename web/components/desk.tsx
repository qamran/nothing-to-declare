import type { ReactNode, Ref } from "react";
import styles from "./desk.module.css";

/** The place for the note, the monitor and the agent. */
export function Middle({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <main className={styles.middle} data-wide={wide}>
      {children}
    </main>
  );
}

/** The wooden desk at the bottom. It holds the controls. */
export function Desk({ children }: { children: ReactNode }) {
  return (
    <section className={styles.desk} aria-label="Your desk">
      {children}
    </section>
  );
}

/** A note taped to the wall by Ilse, the supervisor. */
export function Note({ children }: { children: ReactNode }) {
  return (
    <aside className={styles.note} aria-label="Note from your supervisor">
      {children}
    </aside>
  );
}

export function Monitor({
  on,
  status,
  counter,
  ref,
  controls,
  children,
}: {
  on: boolean;
  status: string;
  counter: string;
  ref?: Ref<HTMLElement>;
  controls?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section ref={ref} className={styles.monitor} aria-label="X-ray monitor">
      <div className={styles.screen}>{children}</div>
      <div className={styles.plate}>
        <span>
          <i className={styles.lamp} data-on={on} />
          {status}
        </span>
        <span>{counter}</span>
      </div>
      {controls}
    </section>
  );
}

export function IdleScreen({ children }: { children: ReactNode }) {
  return <div className={styles.idle}>{children}</div>;
}

export type Mood = "waiting" | "reading" | "fooled";

export function Robot() {
  return (
    <svg viewBox="0 0 140 150" aria-hidden="true">
      <path d="M18 150v-30q0-22 24-22h56q24 0 24 22v30z" fill="#2b7f8c" />
      <rect x="27" y="24" width="86" height="70" rx="17" fill="#d9e4df" />
      <rect x="37" y="38" width="66" height="34" rx="11" fill="#12303a" />
      <circle className={styles.eye} cx="55" cy="55" r="7" />
      <circle className={styles.eye} cx="85" cy="55" r="7" />
      <path d="M70 24V9" stroke="#d9e4df" strokeWidth="5" />
      <circle cx="70" cy="8" r="6" fill="var(--amber)" />
    </svg>
  );
}

export function AgentBooth({ mood, says }: { mood: Mood; says: string }) {
  return (
    <aside className={styles.clerk} aria-label="Inbox agent">
      <div className={styles.booth} data-mood={mood}>
        <Robot />
      </div>
      <p className={styles.says}>{says}</p>
    </aside>
  );
}
