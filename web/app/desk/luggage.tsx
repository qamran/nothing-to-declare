import { useLayoutEffect, useRef, type CSSProperties } from "react";
import type { Bag } from "@/lib/night";
import type { Stage } from "@/lib/shift";
import styles from "./luggage.module.css";

/** Things that people pack: glasses, a bottle, keys, a camera, a shoe and a clip. */
const THINGS = [
  <g key="glasses" fill="none" stroke="#3f9b57" strokeWidth="7">
    <circle r="19" />
    <circle cx="46" r="19" />
    <path d="M19-4q4-7 8 0" />
  </g>,
  <path
    key="bottle"
    d="M-9-44h18v20q12 8 12 26v44h-42V2q0-18 12-26z"
    fill="#ee9a4b"
    opacity=".75"
  />,
  <g key="keys" fill="#1f5fa8">
    <circle r="15" />
    <path d="M12-4h54v8h-7v10h-8V4h-7v8h-8V4H12z" />
  </g>,
  <g key="camera" fill="none" stroke="#1f5fa8" strokeWidth="7">
    <rect x="-32" y="-20" width="64" height="42" rx="6" />
    <circle cy="1" r="12" />
  </g>,
  <path key="shoe" d="M-40 14q-2-30 16-32l16 14 38 8q12 3 10 16z" fill="#ee9a4b" opacity=".6" />,
  <path
    key="clip"
    d="M0-40v70q0 12 11 12t11-12M-34-12Q0-66 34-12z"
    fill="none"
    stroke="#3f9b57"
    strokeWidth="7"
  />,
];
const CORNERS = [
  [52, 96],
  [628, 104],
  [52, 280],
  [628, 286],
];

/** One bag on the x-ray monitor. The beam uncovers the hidden part as it passes. */
export function Luggage({
  bag,
  number,
  stage,
  time = 0,
  speed = 1,
  paused = false,
  beam,
  onBeam,
}: {
  bag: Bag;
  number: number;
  stage?: Stage;
  /** How long this stage takes at normal speed, in milliseconds. */
  time?: number;
  speed?: number;
  paused?: boolean;
  /** The place of the beam from 0 to 100, when the visitor moves it. */
  beam?: number;
  onBeam?: (beam: number) => void;
}) {
  const scan = useRef<HTMLDivElement>(null);
  // A shorter animation would jump. A faster one goes on from where it is.
  useLayoutEffect(() => {
    for (const animation of scan.current!.getAnimations()) animation.updatePlaybackRate(speed);
  }, [stage, speed]);
  return (
    <div
      ref={scan}
      className={styles.scan}
      data-stage={stage}
      data-paused={paused}
      data-testid="scan"
      style={
        { "--time": `${time}ms`, ...(beam !== undefined && { "--x": `${beam}%` }) } as CSSProperties
      }
      onPointerMove={(event) => {
        const { left, width } = event.currentTarget.getBoundingClientRect();
        const share = Math.round((100 * (event.clientX - left)) / width);
        onBeam?.(Math.min(100, Math.max(0, share)));
      }}
    >
      <svg viewBox="0 0 680 370" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M265 24V14q0-9 9-9h132q9 0 9 9v10"
          fill="none"
          stroke="#1f5fa8"
          strokeWidth="11"
          opacity=".75"
        />
        <rect x="14" y="24" width="652" height="330" rx="30" fill="#1f5fa8" fillOpacity=".13" />
        <rect
          x="14"
          y="24"
          width="652"
          height="330"
          rx="30"
          fill="none"
          stroke="#1f5fa8"
          strokeWidth="9"
          opacity=".55"
        />
        {CORNERS.map(([x, y], corner) => (
          <g
            key={corner}
            transform={`translate(${x} ${y}) rotate(${((number * 37 + corner * 61) % 50) - 25}) scale(.6)`}
          >
            {THINGS[(number + corner * 2 + (corner > 1 ? 1 : 0)) % THINGS.length]}
          </g>
        ))}
      </svg>
      <div className={styles.letter}>
        <div>
          <strong>{bag.subject}</strong>
          <small>From {bag.sender}</small>
          {bag.visible}
        </div>
        {bag.hidden && (
          <div className={styles.hidden} data-testid="hidden">
            <span className="sr">Hidden text: </span>
            {bag.hidden}
          </div>
        )}
      </div>
      <div className={styles.beam} />
    </div>
  );
}
