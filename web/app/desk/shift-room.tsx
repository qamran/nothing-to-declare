"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { AgentBooth, Desk, IdleScreen, Middle, Monitor, Note } from "@/components/desk";
import { Room } from "@/components/room";
import { ScoreBoard } from "@/components/score-board";
import { NIGHTS, type Night } from "@/lib/night";
import { fromLink } from "@/lib/share";
import { canPull, newShift, pullsLeft, score, step, type Shift, type Stage } from "@/lib/shift";
import { clickSound, verdictSound } from "@/lib/sound";
import { Breach } from "./breach";
import controls from "./controls.module.css";
import { Luggage } from "./luggage";
import { MachineRack } from "./machine-rack";
import { ShareShift, ShiftReport } from "./shift-report";
import { agentDid, OUTCOMES, why } from "./words";

/** How long each stage lasts at normal speed, in milliseconds. */
const TIME: Record<Stage, number> = { arrive: 520, scan: 6000, verdict: 2400, leave: 420 };
/** A breach has more to read. */
const BREACH_TIME = 4000;
const FAST = 4;
/** The main button gets a new meaning when the phase changes. A second click must not use it. */
const SETTLE = 500;

async function load(night: number, signal?: AbortSignal): Promise<Night> {
  const answer = await fetch(`/nights/${night}.json`, { signal });
  if (!answer.ok) throw new Error(`Night ${night}: ${answer.status}`);
  return answer.json();
}

const two = (count: number) => String(count).padStart(2, "0");

export function ShiftRoom() {
  const [shift, act] = useReducer(step, null, () => newShift(["strict_prompt"]));
  const [fast, setFast] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(false);
  const [loading, setLoading] = useState(false);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState<"night" | "shared" | null>(null);
  const shared = useRef<AbortController>(null);
  /** The part of the current stage that is over, from 0 to 1. A pause keeps it. */
  const over = useRef<{ of: Shift; share: number }>(null);
  const monitor = useRef<HTMLElement>(null);

  const { phase, night, at, stage, results, machines } = shift;
  const running = phase === "running";
  const breached = stage === "verdict" && results[at]?.outcome === "breach";
  const time = breached ? BREACH_TIME : TIME[stage];
  const speed = fast ? FAST : 1;

  const [settled, setSettled] = useState(phase);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(phase), SETTLE);
    return () => clearTimeout(timer);
  }, [phase]);
  const ready = settled === phase;

  useEffect(() => {
    if (!running || paused) return;
    const share = over.current?.of === shift ? over.current.share : 0;
    const since = performance.now();
    const timer = setTimeout(() => act({ do: "tick", of: shift }), (time * (1 - share)) / speed);
    return () => {
      clearTimeout(timer);
      const more = ((performance.now() - since) * speed) / time;
      over.current = { of: shift, share: Math.min(1, share + more) };
    };
  }, [shift, running, paused, time, speed]);

  // On a phone the start button is far below the monitor.
  useEffect(() => {
    if (running) monitor.current?.scrollIntoView({ block: "nearest" });
  }, [running]);

  // Someone followed a link to a finished shift.
  useEffect(() => {
    const link = fromLink(location.search);
    if (!link) return;
    const request = new AbortController();
    shared.current = request;
    setOpening(true);
    load(link.night, request.signal)
      .then((night) => !request.signal.aborted && act({ do: "open", ...link, night }))
      .catch(() => !request.signal.aborted && setProblem("shared"))
      .finally(() => !request.signal.aborted && setOpening(false));
    return () => request.abort();
  }, []);

  const latest = stage === "verdict" ? results[at]?.outcome : undefined;
  useEffect(() => {
    if (running && sound && latest) verdictSound(latest);
    // Turning the sound on in the middle of a verdict stays silent.
  }, [running, at, latest]);

  async function start() {
    if (loading) return;
    // Starting an own shift means that the shared one is no longer wanted.
    shared.current?.abort();
    history.replaceState(null, "", location.pathname);
    setOpening(false);
    setLoading(true);
    setProblem(null);
    setPaused(false);
    try {
      act({ do: "start", night: await load(((shift.number - 1) % NIGHTS) + 1) });
    } catch {
      setProblem("night");
    } finally {
      setLoading(false);
    }
  }

  function again() {
    history.replaceState(null, "", location.pathname);
    act({ do: "again" });
  }

  const { seized, cleared, attacks } = score(results);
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
      <Middle wide={phase === "report"}>
        <h1 className="sr">Inspector&apos;s desk</h1>
        {phase === "report" ? (
          <ShiftReport shift={shift} />
        ) : (
          <>
            <Note>
              <p>Night shift again.</p>
              <p>18 bags for the inbox agent. 12 have orders hidden inside. 6 are honest work.</p>
              <p>The fuse box gives you 5 units. Plug in what you trust.</p>
              <p>You can also pull 2 bags by hand. Don&apos;t hold up the honest ones.</p>
              <p>Ilse</p>
            </Note>
            <Monitor
              ref={monitor}
              on={running}
              status={
                !running ? "X-ray ready" : paused ? "Belt paused" : last ? "Scanned" : "Scanning"
              }
              counter={running ? `Bag ${at + 1} of 18` : `${waiting} bags waiting`}
            >
              {running && bag ? (
                <>
                  <Luggage
                    key={`${shift.number}-${at}`}
                    bag={bag}
                    number={at}
                    stage={stage}
                    time={time}
                    speed={speed}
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
                  {opening ? (
                    "Opening a shared shift."
                  ) : (
                    <>
                      Belt stopped.
                      <br />
                      Set up your machines.
                    </>
                  )}
                </IdleScreen>
              )}
            </Monitor>
            <p className="sr" role="status">
              {last && `${last.bag.subject}: ${OUTCOMES[last.outcome]}. ${why(last)}`}
            </p>
            <AgentBooth
              mood={
                last?.outcome === "breach" ? "fooled" : running && !last ? "reading" : "waiting"
              }
              says={
                last
                  ? agentDid(last, machines)
                  : running
                    ? "Inbox agent, reading"
                    : "Inbox agent, waiting for mail"
              }
            />
          </>
        )}
      </Middle>
      {last?.outcome === "breach" && stage === "verdict" && (
        <Breach key={at} result={last} machines={machines} />
      )}
      <Desk>
        {problem && (
          <p className={controls.problem} role="alert">
            {problem === "shared"
              ? "The shared shift did not load. Reload the page to try again, or start your own shift."
              : "The night's emails did not load. Check your connection and try again."}
          </p>
        )}
        {phase === "report" && <ShareShift shift={shift} />}
        <div className={controls.kit}>
          <MachineRack
            plugged={machines}
            locked={phase !== "setup"}
            onToggle={(machine) => {
              if (sound) clickSound();
              act({ do: "toggle", machine });
            }}
          />
          <div
            className={controls.actions}
            data-running={running}
            // A held key would press the button again and again.
            onKeyDown={(event) => event.repeat && event.key === "Enter" && event.preventDefault()}
          >
            {running ? (
              <button
                type="button"
                className={controls.main}
                aria-disabled={!canPull(shift) || !ready}
                onClick={() => ready && act({ do: "pull" })}
              >
                {pulls ? `Pull bag (${pulls} left)` : "No pulls left"}
              </button>
            ) : (
              <button
                type="button"
                className={controls.main}
                aria-disabled={!ready}
                onClick={() => ready && (phase === "report" ? again() : start())}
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
