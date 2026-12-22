# How work is done here

Nothing to Declare is built in five stages, called **deliverables**. Each deliverable is made of **tickets**, which are GitHub issues on the [project board](https://github.com/users/qamran/projects/5). The [design](docs/superpowers/specs/2026-12-22-nothing-to-declare-design.md) explains the product and defines the words we use.

## From ticket to live site

1. **Pick the next ticket.** It must have a goal, success criteria and a way to check them. The ticket form asks for all three.
2. **Work on the deliverable's branch.** There is one branch for each deliverable, for example `deliverable-1-foundations`. Finish one ticket before starting the next.
3. **Test, then commit.** Name the ticket in every commit message:

   ```
   Add the ticket form

   Closes #20
   ```

   Use `Closes #20` when the commit finishes the ticket, and `Refs #20` when more work is needed. Give each ticket its own line, because GitHub closes only the first ticket in a list such as `Closes #20, #21`.
4. **Open one pull request for the whole deliverable.** The template asks for the tickets and for evidence that the work is done.
5. **Wait for the checks and the review.** Someone who did not write the code reviews it, and real problems are fixed.
6. **Merge with a merge commit.** This keeps one step per ticket in the history. Merging changes the live site, because Vercel publishes `main`.

## Check your work before pushing

You need Python 3.13 or newer, [uv](https://docs.astral.sh/uv/) and Node.js 22 or newer. The browser tests use the Chrome on your computer. No API key is needed.

```
python -m unittest discover -s scripts/tests
python scripts/ticket_links.py commits origin/main HEAD
cd web
npm ci
npm run typecheck
npm run build
npm test
cd ../api
uv sync
uv run ruff check .
uv run ruff format --check .
uv run mypy .
uv run pytest
```

The second command lists any commits that do not name a ticket.

## Never commit

API keys, real personal data or real email addresses. All people and companies in this project are fictional, and their addresses use reserved domains such as `.example`.
