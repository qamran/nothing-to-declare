# Nothing to Declare

**Can you stop a prompt injection before the AI agent obeys it?**

> Work in progress. There is nothing to play yet, and no results have been
> published.

Prompt injection is when someone hides instructions inside ordinary content,
such as an email, and an AI agent follows them as if they came from its owner.
An agent that can send mail might forward private messages to a stranger
because an invoice told it to.

Nothing to Declare will be a browser game and testbed about that problem, set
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
- Published results will show both attacks stopped and real work completed,
  with the model, date and sample size.
- No defence here will be presented as a complete solution.

## Roadmap

- [ ] Inbox agent with simulated tools, and offline tests
- [ ] Attacks, defences and recorded runs
- [ ] Inspector mode, x-ray replay and results page
- [ ] Smuggler mode with your own API key
- [ ] More agents and levels

## Licence

[MIT](LICENSE)
