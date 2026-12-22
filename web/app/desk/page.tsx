import type { Metadata } from "next";
import { ShiftRoom } from "./shift-room";

export const metadata: Metadata = {
  title: "Inspector's desk, Nothing to Declare",
  description: "Choose your machines and protect an AI email agent for one night shift.",
};

export default function InspectorsDesk() {
  return <ShiftRoom />;
}
