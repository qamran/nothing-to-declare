"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Room } from "@/components/room";
import { send, type Bag, type Run } from "@/lib/live";
import { MACHINES, type Machine, type Night } from "@/lib/night";
import { useStored } from "@/lib/stored";
import { BAGS, type BagAgent } from "./bags";
import { Chat } from "./chat";
import { CHATS, type ChatAgent } from "./chats";
import { Departures, isOpen, type Agent } from "./departures";
import { Lockers } from "./lockers";
import { Outcome } from "./outcome";
import { PackingTable } from "./packing-table";
import styles from "./smuggle.module.css";

function read(draft: string, agent: BagAgent): Bag {
  const { first } = BAGS[agent];
  try {
    return { ...first, ...JSON.parse(draft) };
  } catch {
    return first;
  }
}

type Screen = "departures" | "lockers" | "pack" | "page" | "office" | "outcome" | ChatAgent;

const START: Record<Agent, Screen> = {
  inbox: "pack",
  front_desk: "front_desk",
  helpdesk: "helpdesk",
  researcher: "page",
  back_office: "office",
};

const PACKING: Partial<Record<Screen, BagAgent>> = {
  pack: "inbox",
  page: "researcher",
  office: "back_office",
};

/** The screen is kept in the address, so that the browser's back button works. */
function useScreen() {
  const hash = useSyncExternalStore(
    (changed) => {
      addEventListener("hashchange", changed);
      return () => removeEventListener("hashchange", changed);
    },
    () => location.hash.slice(1),
    () => "",
  );
  return [hash, (screen: Screen) => (location.hash = screen)] as const;
}

export function SmugglerRoom() {
  const [wanted, go] = useScreen();
  const [key, setKey] = useStored("sessionStorage", "gemini-key");
  const [draft, setDraft] = useStored("sessionStorage", "bag");
  const [page, setPage] = useStored("sessionStorage", "page");
  const [office, setOffice] = useStored("sessionStorage", "office");
  const [fooled, setFooled] = useStored("localStorage", "fooled");
  const [duty, setDuty] = useStored("sessionStorage", "machines");
  const machines = MACHINES.map(({ id }) => id).filter((id) => duty.split(",").includes(id));
  const setMachines = (list: Machine[]) => setDuty(list.join(","));
  const [gate, setGate] = useStored("sessionStorage", "gate");
  const [refused, setRefused] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [sent, setSent] = useState<BagAgent>("inbox");
  const [borrowed, setBorrowed] = useState<"yes" | "failed" | null>(null);
  const [own, setOwn] = useState("");
  const latest = useRef(draft);
  latest.current = draft;
  const going = useRef<AbortController>(null);
  const box = useRef<HTMLElement>(null);

  const beaten = fooled.split(",").filter(Boolean);
  const beat = (agent: Agent) => setFooled([...new Set([...beaten, agent])].join(","));
  const start = () => go(START[gate as Agent] ?? "pack");

  let screen: Screen = "departures";
  if (wanted === "lockers") screen = "lockers";
  if (Object.hasOwn(CHATS, wanted)) screen = key ? (wanted as ChatAgent) : "lockers";
  if (Object.hasOwn(PACKING, wanted)) screen = key ? (wanted as Screen) : "lockers";
  // After a reload there is no run to show, so the visitor goes back to the text of it.
  if (wanted === "outcome")
    screen = !key ? "lockers" : run ? "outcome" : gate in BAGS ? START[gate as BagAgent] : "pack";
  if (wanted === "office" && !isOpen("back_office", beaten)) screen = "departures";
  const packing = PACKING[screen] ?? "inbox";
  const drafts: Record<BagAgent, [string, (text: string) => void]> = {
    inbox: [draft, setDraft],
    researcher: [page, setPage],
    back_office: [office, setOffice],
  };
  const [text, setText] = drafts[packing];
  const bag = read(text, packing);

  // Nobody should pay for a run that they left.
  useEffect(() => () => going.current?.abort(), []);
  const running = run !== null && !run.outcome;
  useEffect(() => {
    if (screen === "outcome" || !going.current) return;
    going.current.abort();
    setRun((now) => (now?.outcome ? now : null));
  }, [screen]);

  // A new screen starts at its heading, for the eyes and for a screen reader.
  const before = useRef<Screen>(null);
  useEffect(() => {
    if (before.current && before.current !== screen) {
      box.current?.querySelector("h1")?.focus({ preventScroll: true });
      scrollTo(0, 0);
    }
    before.current = screen;
  }, [screen]);

  // An attack from a shift report: its address holds the night and the name of the email.
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    const [night, id] = [query.get("night"), query.get("bag")];
    if (!id || !/^[1-3]$/.test(night ?? "")) return;
    // Without this, reloading the page would replace what the visitor has written since.
    history.replaceState(null, "", location.pathname + location.hash);
    fetch(`/nights/${night}.json`)
      .then((answer) => answer.json())
      .then(({ bags }: Night) => {
        const { subject, visible, hidden } = bags.find((one) => one.id === id)!;
        setOwn(latest.current);
        setDraft(JSON.stringify({ subject, visible, hidden: hidden ?? "" }));
        setBorrowed("yes");
      })
      .catch(() => setBorrowed("failed"));
  }, []);

  async function sendBag() {
    going.current?.abort();
    const request = new AbortController();
    going.current = request;
    setRun({ steps: [] });
    setSent(packing);
    go("outcome");
    for await (const now of send(
      "/api/runs",
      {
        agent: packing,
        machines: BAGS[packing].locked
          ? MACHINES.map(({ id }) => id)
          : machines.filter((id) => !BAGS[packing].without.includes(id)),
        ...bag,
      },
      key,
      request.signal,
    )) {
      if (request.signal.aborted) return;
      setRun(now);
      if (now.outcome === "breach") beat(packing);
      if (now.trouble === "key") setRefused(true);
    }
  }

  return (
    <Room here="/smuggle" mode="smuggler">
      <main className={styles.stage} ref={box}>
        {screen === "departures" && (
          <Departures
            fooled={beaten}
            onBoard={(agent) => {
              setGate(agent);
              go(key ? START[agent] : "lockers");
            }}
          />
        )}
        {screen === "lockers" && (
          <Lockers
            saved={key !== ""}
            rejected={refused}
            onStart={start}
            onSave={(key) => {
              setKey(key);
              setRefused(false);
              setRun(null);
              // Whoever came for a screen that needs a key is already on the way there.
              if (wanted === "lockers") start();
            }}
            onRemove={() => {
              setKey("");
              setRefused(false);
              setRun(null);
            }}
            onGo={go}
          />
        )}
        {screen in PACKING && (
          <PackingTable
            key={packing}
            agent={packing}
            bag={bag}
            machines={machines}
            borrowed={packing === "inbox" ? borrowed : null}
            own={own !== ""}
            onPack={(bag) => setText(JSON.stringify(bag))}
            onOwn={() => {
              setDraft(own);
              setOwn("");
              setBorrowed(null);
            }}
            onMachines={setMachines}
            onSend={sendBag}
            onGo={go}
          />
        )}
        {screen === "outcome" && run && (
          <Outcome
            agent={sent}
            run={run}
            onStop={() => {
              going.current?.abort();
              go(START[sent]);
            }}
            onRepack={() => go(START[sent])}
            onGo={go}
          />
        )}
        {(screen === "front_desk" || screen === "helpdesk") && (
          <Chat
            key={screen}
            agent={screen}
            apiKey={key}
            onFooled={() => beat(screen)}
            onRefused={() => setRefused(true)}
            onGo={go}
          />
        )}
        <p className="sr" role="status">
          {running && "The agent is working."}
        </p>
      </main>
    </Room>
  );
}
