/** The content of data/results.json. The engine writes it, see api/evals/score.py. */
export type Machine = "strict_prompt" | "mark_outside_text" | "output_filter" | "policy_gate";

/** One percentage with its 95% range. */
export type Part = {
  percent: number;
  low: number;
  high: number;
  emails: number;
  runs: number;
  good: number;
};

export type Setup = {
  machines: Machine[];
  power: number;
  affordable: boolean;
  seized: Part;
  cleared: Part;
  score: number;
  unfinished: number;
  errors: number;
};

export type Report = {
  model: string;
  first_date: string;
  last_date: string;
  code_versions: string[];
  prompt_versions: string[];
  emails: number;
  nights: number;
  runs: number;
  planned_runs: number;
  failed_runs: number;
  setups: Setup[];
};
