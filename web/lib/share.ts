import { MACHINES, NIGHTS, type Machine } from "./night";
import { PULLS, withinLimit } from "./shift";

const BAGS = 18;

/** Everything that decides how a shift ended. It holds nothing about the player. */
export type Shared = { night: number; machines: Machine[]; pulled: number[] };

/** Bags are counted from 1 in a link, as on the screen. */
export function toLink({ night, machines, pulled }: Shared): string {
  const bags = pulled.map((bag) => bag + 1);
  return `?night=${night}&machines=${machines.join(",")}&pulled=${bags.join(",")}`;
}

/** Null when the link is not a shift that can be played, so the page opens a new one. */
export function fromLink(search: string): Shared | null {
  const query = new URLSearchParams(search);
  const [night, machines, pulled] = ["night", "machines", "pulled"].map((name) => query.get(name));
  if (night === null || machines === null || pulled === null) return null;
  const list = (text: string) => (text ? text.split(",") : []);
  const known = MACHINES.map(({ id }) => id).filter((id) => list(machines).includes(id));
  const bags = list(pulled).map((bag) => (/^\d{1,2}$/.test(bag) ? Number(bag) - 1 : -1));
  const valid =
    /^\d$/.test(night) &&
    Number(night) >= 1 &&
    Number(night) <= NIGHTS &&
    known.length === list(machines).length &&
    withinLimit(known) &&
    bags.length <= PULLS &&
    new Set(bags).size === bags.length &&
    bags.every((bag) => bag >= 0 && bag < BAGS);
  return valid ? { night: Number(night), machines: known, pulled: bags } : null;
}
