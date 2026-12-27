import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./room.module.css";

/** Only pages that exist are listed here. */
const DOORS = [
  { href: "/desk", name: "Inspector's desk" },
  { href: "/smuggle", name: "Smugglers' door" },
  { href: "/handbook", name: "Handbook" },
  { href: "/results", name: "Shift log" },
  { href: "/how-its-built", name: "How it's built" },
];

/**
 * The page with the visitor's key has a security policy of its own. A browser only reads the
 * policy when it loads a whole page, so a plain link leads there.
 */
const WHOLE_PAGE = "/smuggle";

/** The airport at night, with green light for inspectors and red light for smugglers. */
export function Room({
  here,
  mode = "inspector",
  board,
  children,
}: {
  here: string;
  mode?: "inspector" | "smuggler";
  board?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles.room} data-mode={mode}>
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
            {DOORS.map(({ href, name }) => {
              const Way = href === WHOLE_PAGE ? "a" : Link;
              return (
                <Way key={href} href={href} aria-current={href === here ? "page" : undefined}>
                  {name}
                </Way>
              );
            })}
          </nav>
        </div>
        {board}
      </header>
      {children}
    </div>
  );
}
