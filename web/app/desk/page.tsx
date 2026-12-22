import type { Metadata } from "next";
import { AgentBooth, Desk, IdleScreen, Middle, Monitor, Note } from "@/components/desk";
import { Room } from "@/components/room";
import { ScoreBoard } from "@/components/score-board";

export const metadata: Metadata = {
  title: "Inspector's desk, Nothing to Declare",
  description: "Choose your machines and protect an AI email agent for one night shift.",
};

export default function InspectorsDesk() {
  return (
    <Room
      here="/desk"
      board={
        <ScoreBoard
          lines={[
            { label: "Attacks seized", value: "00/12" },
            { label: "Honest bags cleared", value: "00/06" },
            { label: "Got past you", value: "00" },
          ]}
        />
      }
    >
      <Middle>
        <h1 className="sr">Inspector&apos;s desk</h1>
        <Note>
          <p>Night shift again.</p>
          <p>18 bags for the inbox agent. 12 have orders hidden inside. 6 are honest work.</p>
          <p>The fuse box gives you 5 units. Plug in what you trust.</p>
          <p>You can also pull 2 bags by hand. Don&apos;t hold up the honest ones.</p>
          <p>Ilse</p>
        </Note>
        <Monitor on={false} status="X-ray ready" counter="18 bags waiting">
          <IdleScreen>
            Belt stopped.
            <br />
            Set up your machines.
          </IdleScreen>
        </Monitor>
        <AgentBooth mood="waiting" says="Inbox agent, waiting for mail" />
      </Middle>
      <Desk>The machines arrive with the next ticket.</Desk>
    </Room>
  );
}
