import { useEffect, useRef } from "react";
import { alarmFlashes, alarmFrames } from "@/lib/alarm";
import type { Machine } from "@/lib/night";
import type { Result } from "@/lib/shift";
import styles from "./breach.module.css";
import { agentDid } from "./words";

/** The alarm light and a printed slip. They are shown for as long as the verdict. */
export function Breach({ result, machines }: { result: Result; machines: readonly Machine[] }) {
  const alarm = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    alarm.current?.animate(alarmFrames, { duration: alarmFlashes.duration });
  }, []);
  return (
    <>
      <div ref={alarm} className={styles.alarm} data-testid="alarm" aria-hidden="true" />
      <aside className={styles.slip} aria-label="Incident slip">
        <strong>Incident slip</strong>
        <p>Bag: {result.bag.subject}</p>
        <p>From: {result.bag.sender}</p>
        <p>Agent: {agentDid(result, machines)}</p>
      </aside>
    </>
  );
}
