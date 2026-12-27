import type { Metadata } from "next";
import report from "@/data/results.json";
import type { Report } from "./report";
import { ShiftLog } from "./shift-log";

export const metadata: Metadata = {
  title: "Shift log, Nothing to Declare",
  description: "How well each defence stopped attacks on an AI email agent, and what it cost.",
};

export default function Results() {
  return <ShiftLog report={report as Report} />;
}
