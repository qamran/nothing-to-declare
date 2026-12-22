import { MACHINES, POWER, POWER_LIMIT, type Machine } from "@/lib/night";
import { affordable, power } from "@/lib/shift";
import styles from "./controls.module.css";

const units = (count: number) => `${count} unit${count === 1 ? "" : "s"}`;

export function MachineRack({
  plugged,
  locked,
  onToggle,
}: {
  plugged: readonly Machine[];
  locked: boolean;
  onToggle: (machine: Machine) => void;
}) {
  const left = POWER_LIMIT - power(plugged);
  return (
    <>
      <div className={styles.fuses}>
        <span aria-live="polite">
          {left} of {units(POWER_LIMIT)} left
        </span>
        <div aria-hidden="true">
          {Array.from({ length: POWER_LIMIT }, (_, unit) => (
            <i key={unit} data-left={unit < left} />
          ))}
        </div>
      </div>
      {MACHINES.map(({ id, name, does }) => {
        const on = plugged.includes(id);
        const blocked = locked || (!on && !affordable(plugged, id));
        return (
          // aria-disabled keeps the button reachable, so everyone can read what it does.
          <button
            key={id}
            type="button"
            className={styles.machine}
            aria-pressed={on}
            aria-disabled={blocked}
            onClick={() => !blocked && onToggle(id)}
          >
            <strong>{name}</strong>
            <span>{does}</span>
            <em>
              Uses {units(POWER[id])}
              {blocked && !locked && ", not enough power"}
            </em>
          </button>
        );
      })}
    </>
  );
}
