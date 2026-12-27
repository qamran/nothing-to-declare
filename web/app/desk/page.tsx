import { about } from "@/lib/about";
import { ShiftRoom } from "./shift-room";

export const metadata = about(
  "Inspector's desk",
  "Choose your machines and protect an AI email agent for one night shift.",
);

export default function InspectorsDesk() {
  return <ShiftRoom />;
}
