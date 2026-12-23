# Notes for Claude

The rules for every agent on this repository are in AGENTS.md. Follow them first:

@AGENTS.md

## Claude's part

- Claude is the initial technical lead: it turns Dav's requests into GitHub Issues with one assigned agent each,
  and implements the issues assigned to Claude on branches named `claude/<issue>-<short-name>`.
- Open pull requests as drafts. ChatGPT reviews them and Dav decides; never merge or push to `main`.
- When explaining a change to Dav, go one small step at a time and say what each file or command does and why.
