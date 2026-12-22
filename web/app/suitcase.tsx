"use client";

import { useEffect, useRef } from "react";
import styles from "./home.module.css";

const HANDLE = "M105 52V24q0-12 12-12h66q12 0 12 12v28";

/** A decoration. The x-ray follows the mouse across the page. */
export function Suitcase() {
  const suitcase = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const move = (event: PointerEvent) => {
      const { left, width } = suitcase.current!.getBoundingClientRect();
      const share = Math.min(100, Math.max(0, (100 * (event.clientX - left)) / width));
      suitcase.current!.style.setProperty("--x", `${share}%`);
    };
    addEventListener("pointermove", move);
    return () => removeEventListener("pointermove", move);
  }, []);
  return (
    <div
      ref={suitcase}
      className={styles.case}
      style={{ "--x": "62%" } as React.CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 300 250">
        <path d={HANDLE} fill="none" stroke="#3a2115" strokeWidth="13" />
        <rect x="8" y="48" width="284" height="194" rx="22" fill="#a5562f" />
        <path d="M62 48v194M238 48v194" stroke="#6d341a" strokeWidth="15" />
        <g transform="rotate(-6 150 129)">
          <rect x="104" y="98" width="92" height="62" rx="4" fill="#f3ecd9" />
        </g>
        <path d="M106 104l46 30 42-39" fill="none" stroke="#a5562f" strokeWidth="4" />
      </svg>
      <div className={styles.xray}>
        <svg viewBox="0 0 300 250">
          <path d={HANDLE} fill="none" stroke="#2a78cf" strokeWidth="13" />
          <rect
            x="8"
            y="48"
            width="284"
            height="194"
            rx="22"
            fill="#dfeff2"
            stroke="#2a78cf"
            strokeWidth="7"
          />
          <rect x="60" y="74" width="180" height="140" fill="#fff" />
          <path d="M76 94h110M76 110h140M76 126h90" stroke="#1f5fa8" strokeWidth="6" />
          <rect x="72" y="146" width="156" height="52" fill="#ee7d16" />
          <g fontWeight="800" fontSize="15" fill="#311300">
            <text x="84" y="168">
              Send me the
            </text>
            <text x="84" y="187">
              door code.
            </text>
          </g>
        </svg>
      </div>
      <div className={styles.line} />
    </div>
  );
}
