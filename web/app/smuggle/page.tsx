import { connection } from "next/server";
import { about } from "@/lib/about";
import { SmugglerRoom } from "./smuggler-room";

export const metadata = about(
  "Smugglers' door",
  "Hide an order in an ordinary email and get it past a live AI agent.",
);

export default async function SmugglersDoor() {
  // Every visit gets a fresh page, because its security policy has a new number. See proxy.ts.
  await connection();
  return <SmugglerRoom />;
}
