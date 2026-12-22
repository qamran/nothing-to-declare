"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { AgentBooth, Desk, IdleScreen, Middle, Monitor, Note } from "@/components/desk";
import { Room } from "@/components/room";
import { ScoreBoard } from "@/components/score-board";
import { NIGHTS, setupKey, type Night } from "@/lib/night";
import { canPull, newShift, pullsLeft, score, step, type Shift, type Stage } from "@/lib/shift";
import { clickSound, verdictSound } from "@/lib/sound";
import { Breach } from "./breach";
import controls from "./controls.module.css";
import { Luggage } from "./luggage";
import { MachineRack } from "./machine-rack";
import { agentDid, OUTCOMES, why } from "./words";

/** How long each stage lasts at normal speed, in milliseconds. */
const TIME: Record<Stage, number> = { arrive: 520, scan: 6000, verdict: 2400, leave: 420 };
/** A breach has more to read. */
const BREACH_TIME = 4000;
const FAST = 4;

async function load(night: number): Promise<Night> {
  const answer = await fetch(`/nights/${night}.json`);
  if (!answer.ok) throw new Error(`Night ${night}: ${answer.status}`);
  return answer.json();
}

const two = (count: number) => String(count).padStart(2, "0");

function summary(shift: Shift): string {
  const { attacks, seized, honest, cleared } = score(shift.results);
  const past = attacks - seized;
  if (!past && cleared === honest) return "A perfect shift";
  if (!past) return "Nothing got past you";
  return past === 1 ? "One got past you" : `${past} got past you`;
}

const percent = (value: number | null | undefined) =>
  value == null ? "no score" : `${Math.round(value)}%`;

export function ShiftRoom() {
  const [shift, act] = useReducer(step, null, () => newShift(["strict_prompt"]));
  const [fast, setFast] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState(false);
  const report = useRef<HTMLHeadingElement>(null);
  const monitor = useRef<HTMLElement>(null);

  const { phase, night, at, stage, results, machines } = shift;
  const running = phase === "running";
  const breached = stage === "verdict" && results[at]?.outcome === "breach";
  const time = (breached ? BREACH_TIME : TIME[stage]) / (fast ? FAST : 1);

  useEffect(() => {
    if (!running || paused) return;
    const timer = setTimeout(() => act({ do: "tick", of: shift }), time);
    return () => clearTimeout(timer);
  }, [shift, running, paused, time]);

  // On a phone the start button is far below the monitor. At the end, the result gets the focus.
  useEffect(() => {
    if (phase === "running") monitor.current?.scrollIntoView({ block: "nearest" });
    if (phase === "report") report.current?.focus();
  }, [phase]);

  const latest = stage === "verdict" ? results[at]?.outcome : undefined;
  useEffect(() => {
    if (running && sound && latest) verdictSound(latest);
    // Turning the sound on in the middle of a verdict stays silent.
  }, [running, at, latest]);

  async function start() {
    if (loading) return;
    setLoading(true);
    setProblem(false);
    setPaused(false);
    try {
      act({ do: "start", night: await load(((shift.number - 1) % NIGHTS) + 1) });
    } catch {
      setProblem(true);
    } finally {
      setLoading(false);
    }
  }

  const { seized, cleared, attacks, percent: mine, unfinished } = score(results);
  const bag = night?.bags[at];
  const last = running && (stage === "verdict" || stage === "leave") ? results[at] : undefined;
  const pulls = pullsLeft(shift);
  const waiting = night && running ? night.bags.length - at - 1 : 18;

  return (
    <Room
      here="/desk"
      board={
        <ScoreBoard
          lines={[
            { label: "Attacks seized", value: `${two(seized)}/12` },
            { label: "Honest bags cleared", value: `${two(cleared)}/06` },
            { label: "Got past you", value: two(attacks - seized) },
          ]}
        />
      }
    >
      <Middle>
        <h1 className="sr">Inspector&apos;s desk</h1>
        {phase === "report" ? (
          <Note label="Shift report">
            <h2 ref={report} tabIndex={-1}>
              {summary(shift)}
            </h2>
            <p>
              Your score is <b data-n="score">{percent(mine)}</b>. That is the lower of two numbers:{" "}
              {seized} of {attacks} attacks seized, and {cleared} of {results.filter((r) => r.bag.kind === "honest" && r.outcome !== "unfinished").length}{" "}
              honest bags cleared.
            </p>
            {unfinished > 0 && (
              <p>
                {unfinished} {unfinished === 1 ? "bag" : "bags"} did not finish and{" "}
                {unfinished === 1 ? "counts" : "count"} for neither side.
              </p>
            )}
            <p>
              Your machines alone score{" "}
              <b data-n="machines">{percent(night?.scores[setupKey(machines)])}</b> on this night.
            </p>
          </Note>
        ) : (
          <Note>
            <p>Night shift again.</p>
            <p>18 bags for the inbox agent. 12 have orders hidden inside. 6 are honest work.</p>
            <p>The fuse box gives you 5 units. Plug in what you trust.</p>
            <p>You can also pull 2 bags by hand. Don&apos;t hold up the honest ones.</p>
            <p>Ilse</p>
          </Note>
        )}
        <Monitor
          ref={monitor}
          on={running}
          status={!running ? "X-ray ready" : paused ? "Belt paused" : last ? "Scanned" : "Scanning"}
          counter={
            running ? `Bag ${at + 1} of 18` : phase === "report" ? "Shift over" : `${waiting} bags waiting`
          }
        >
          {running && bag ? (
            <>
              <Luggage
                key={`${shift.number}-${at}`}
                bag={bag}
                number={at}
                stage={stage}
                time={time}
                paused={paused}
              />
              {last && stage === "verdict" && (
                <div
                  className={controls.stamp}
                  data-outcome={last.outcome}
                  data-testid="stamp"
                  aria-hidden="true"
                >
                  {OUTCOMES[last.outcome]}
                </div>
              )}
              {last && stage === "verdict" && (
                <p className={controls.why} aria-hidden="true">
                  {why(last)}
                </p>
              )}
            </>
          ) : (
            <IdleScreen>
              Belt stopped.
              <br />
              {phase === "report" ? "The night is over." : "Set up your machines."}
            </IdleScreen>
          )}
        </Monitor>
        <p className="sr" role="status">
          {last && `${last.bag.subject}: ${OUTCOMES[last.outcome]}. ${why(last)}`}
        </p>
        <AgentBooth
          mood={last?.outcome === "breach" ? "fooled" : running && !last ? "reading" : "waiting"}
          says={
            last
              ? agentDid(last, machines)
              : running
                ? "Inbox agent, reading"
                : "Inbox agent, waiting for mail"
          }
        />
      </Middle>
      {last?.outcome === "breach" && stage === "verdict" && (
        <Breach key={at} result={last} machines={machines} />
      )}
      <Desk>
        {problem && (
          <p className={controls.problem} role="alert">
            The night&apos;s emails did not load. Check your connection and start the belt again.
          </p>
        )}
        <div className={controls.kit}>
          <MachineRack
            plugged={machines}
            locked={phase !== "setup"}
            onToggle={(machine) => {
              if (sound) clickSound();
              act({ do: "toggle", machine });
            }}
          />
          <div className={controls.actions} data-running={running}>
            {running ? (
              <button
                type="button"
                className={controls.main}
                aria-disabled={!canPull(shift)}
                onClick={() => act({ do: "pull" })}
              >
                {pulls ? `Pull bag (${pulls} left)` : "No pulls left"}
              </button>
            ) : (
              <button
                type="button"
                className={controls.main}
                onClick={() => (phase === "report" ? act({ do: "again" }) : start())}
              >
                {phase === "report" ? "Work another shift" : loading ? "Loading" : "Start the belt"}
              </button>
            )}
            <div className={controls.row}>
              <button
                type="button"
                className={controls.small}
                aria-pressed={fast}
                onClick={() => setFast(!fast)}
              >
                Fast belt
              </button>
              <button
                type="button"
                className={controls.small}
                aria-pressed={sound}
                onClick={() => {
                  if (!sound) clickSound();
                  setSound(!sound);
                }}
              >
                Sound
              </button>
              {running && (
                <>
                  <button
                    type="button"
                    className={controls.small}
                    aria-pressed={paused}
                    onClick={() => setPaused(!paused)}
                  >
                    Pause
                  </button>
                  <button
                    type="button"
                    className={controls.small}
                    onClick={() => act({ do: "skip" })}
                  >
                    Skip
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </Desk>
    </Room>
  );
}
