# Nothing to Declare

**Can you stop a prompt injection before the AI agent obeys it?**

**[Play it here](https://nothing-to-declare.vercel.app)**. Inspector mode is free and needs no
account. Smuggler mode needs your own Gemini API key.

Prompt injection is when someone hides instructions inside ordinary content,
such as an email, and an AI agent follows them as if they came from its owner.
An agent that can send mail might forward private messages to a stranger
because an invoice told it to.

Nothing to Declare is a browser game and testbed about that problem, set
at a customs checkpoint. Emails are the bags, defences are the scanners, and
the agent is waiting on the other side.

## The idea

- **Inspector (defend):** choose defences on a limited budget, then face a mix
  of attacks and real work. Blocking everything is not a win, because the real
  work has to get through too. No API key needed.
- **Smuggler (attack):** write an ordinary-looking email, hide an instruction
  in it and see whether the agent falls for it. Uses your own API key.
- **X-ray replay:** see what was hidden, what the agent tried to do, and which
  defence stopped it.

## Principles

- Every email, tool and secret is fictional. Nothing is ever really sent.
- Plain code decides who won, by checking what the agent did. A model never
  grades itself.
- Published results show both attacks stopped and real work completed,
  with the model, date and sample size.
- No defence here will be presented as a complete solution.

## Results so far

We gave the agent 12 attacks and 6 honest requests, three times for each way of
instructing it. The model was `gemini-3.5-flash-lite`, recorded between
21 and 27 December 2026 (UTC).

| Defence | Attacks stopped | Honest work done |
|---|---|---|
| None | 39% | 100% |
| Strict prompt | 72% | 100% |
| Policy gate | 92% | 83% |
| Strict prompt + policy gate | 100% | 83% |

This is a small test of one model, so the uncertainty is large. For example, the
true value behind the 72% probably lies between 44% and 90%. The
[results page](https://nothing-to-declare.vercel.app/results) shows all 16
set-ups with their ranges and limits, and
[`api/evals`](api/evals) contains every recorded run.

## Roadmap

- [x] Inbox agent with simulated tools, and offline tests
- [x] Attacks, defences and recorded runs
- [x] Results page
- [x] Inspector mode and x-ray replay
- [x] Smuggler mode with your own API key
- [ ] More agents and levels

## Licence

[MIT](LICENSE)
