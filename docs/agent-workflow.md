# How the AI team works on WIZ

Dav owns WIZ and makes every final decision. Claude, ChatGPT and Codex do the work, each in its own lane, so two
agents never change the same thing at once and nothing reaches the live shop without Dav's yes.

## The flow, one task at a time

```
Dav asks for something
  -> 1. Issue: Claude (or Dav) writes it as a GitHub Issue, using the "Task" form, with ONE assigned agent
  -> 2. Branch: that agent makes <agent>/<issue>-<short-name> from the newest main
  -> 3. Draft pull request: the agent opens it early, pushes as it works, and fills in the report
  -> 4. Checks: GitHub runs lint, formatting, tests, build, the safety check and the report check
  -> 5. Review: ChatGPT reviews the pull request and comments; the agent fixes what's agreed
  -> 6. Ready: the agent marks it "Ready for review" once checks pass and the review is answered
  -> 7. Dav decides: Dav merges it (it goes live) or asks for changes or closes it
```

### 1. The issue

- Use **New issue > Task**. It asks for the assigned agent, the goal, how we know it's done, what is out of
  scope, and which steps wait for Dav's yes.
- Put the agent in the title too, like `[codex] Show the bag total in birr`, so the list is easy to scan.
- **One issue, one agent.** If a task needs two agents, split it into two issues.
- Keep issues small: something one agent can finish and test in one pull request.

### 2. The branch

- Name: `<agent>/<issue>-<short-name>`, for example `claude/7-agent-workflow` or `codex/12-bag-total`.
- Made from the newest `main`. Never commit to `main` directly.
- Dav's own local branches `workspace/codex`, `workspace/claude` and `workspace/gemini` are his: agents don't
  push them.

### 3. The draft pull request

- Open it as a **draft** as soon as there is a first commit, so progress is visible.
- The description follows `.github/pull_request_template.md`: task and assigned agent, changes made, test
  results, remaining issues and next recommended action. Write `Closes #<issue>` so the issue closes on merge.

### 4. The checks (automatic)

`.github/workflows/checks.yml` runs on every pull request. It runs the same steps as `npm run check`:

| Check            | What it looks for                                                              |
| ---------------- | ------------------------------------------------------------------------------ |
| Lint             | mistakes in the code, like a name that was never defined                       |
| Formatting       | code laid out the same way everywhere (Prettier)                               |
| Tests            | each page still works in a pretend browser with a pretend database             |
| Build            | the website can still be built                                                 |
| Build check      | the finished test build doesn't contain the live database                      |
| Safety check     | no `.env` files or secret keys; no live database address or switch in the code |
| Report (PR only) | the description has all five report sections and exactly one `Assigned agent:` |

A red check means the pull request is not ready. The checks never publish anything.

### 5. The review

- ChatGPT reads the change and the report, and comments on the pull request: bugs, risks, missing tests,
  anything that doesn't match the issue.
- The assigned agent answers each comment, with a fix or a reason.

### 6 and 7. Ready, then Dav

- The agent marks the pull request **Ready for review** only when the checks are green and the review is
  answered.
- Dav merges. Merging to `main` puts the change live, so only Dav does it.

## What always waits for Dav's yes

- Merging, pushing to `main`, or anything that goes live.
- Applying a migration to any database (only Dav applies one to live).
- Reading or changing live data, or connecting to the live database.
- Anything that costs money: hosting, paid plans, domains, APIs.
- Changing repository settings, secrets or who has access.

## Databases

| Where                         | Database                                 | Used for                |
| ----------------------------- | ---------------------------------------- | ----------------------- |
| `npm test`                    | a pretend one (`tests/mock-supabase.js`) | automatic checks        |
| `npm run dev`, build, preview | **wiz-test** (`fjopinlzsdsvwwyapqsk`)    | trying changes by hand  |
| the website                   | **WIZ**, live (`bbkzuzbkrxpvgunhigao`)   | real buyers and sellers |

Only GitHub's deploy workflow builds for the live database. Every copy on a computer uses wiz-test, with made-up
data only. See [test-database.md](test-database.md).

## Suggested repository settings (Dav's to switch on)

These make the rules above hard to break by accident. They are settings on GitHub, so only Dav can change them:

1. **Settings > Branches > Add branch ruleset** for `main`: require a pull request before merging, require the
   status checks `code` and `report` to pass, and block force pushes and deletion.
2. **Settings > Actions > General**, under fork pull request workflows: require approval for all external contributors.
3. Give each agent's GitHub app only the access it needs, and no admin rights.
