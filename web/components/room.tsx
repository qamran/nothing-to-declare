import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./room.module.css";

/** Only pages that exist are listed here. */
const DOORS = [
  { href: "/desk", name: "Inspector's desk" },
  { href: "/handbook", name: "Handbook" },
  { href: "/results", name: "Shift log" },
  { href: "/how-its-built", name: "How it's built" },
];

/** The airport at night. Every Inspector screen stands in it. */
export function Room({
  here,
  board,
  children,
}: {
  here: string;
  board?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles.room}>
      <header className={styles.wall}>
        <div>
          <Link className={styles.sign} href="/">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <path d="M29 3h42l26 26v42L71 97H29L3 71V29z" fill="#fff" />
              <path
                d="M27 41h46v34H27zM40 41v-9h20v9"
                fill="none"
                stroke="var(--green)"
                strokeWidth="7"
              />
            </svg>
            Nothing to Declare
          </Link>
          <nav className={styles.doors} aria-label="Main">
            {DOORS.map(({ href, name }) => (
              <Link key={href} href={href} aria-current={href === here ? "page" : undefined}>
                {name}
              </Link>
            ))}
          </nav>
        </div>
        {board}
      </header>
      {children}
    </div>
  );
}
