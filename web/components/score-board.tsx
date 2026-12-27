import styles from "./score-board.module.css";

export type Line = { label: string; value: string };

/** An airport board. A letter that changes gets a new key, so only that flap turns. */
export function ScoreBoard({ lines }: { lines: Line[] }) {
  return (
    <dl className={styles.board} aria-label="Shift score">
      {lines.map(({ label, value }) => (
        <div key={label} style={{ display: "contents" }}>
          <dt>{label}</dt>
          <dd>
            <span className="sr">{value}</span>
            {[...value].map((letter, place) => (
              <span key={`${place}${letter}`} className={styles.flap} aria-hidden="true">
                {letter}
              </span>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}
