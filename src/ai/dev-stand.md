# Local dev stand for tests: starting it and reading its log

The dev stand is the application of the project started on this computer for e2ed tests: the tests run by `e2ed-ai test`
open its pages, and it shows the changes of the application code of this working copy. This document is for any agent
that needs a dev stand; what only the AI pipeline does is in the last section. You are in the pipeline only if you
follow its playbook (the document `e2ed-ai`, the skill `e2ed-ai`); otherwise skip that section. All commands are run
from the project directory (the directory that contains `autotests`), `e2ed-ai <subcommand>` means
`node -e "require('e2ed/bin/ai')" -- <subcommand>`.

## Starting

The dev stand belongs to a run of `e2ed-ai`: its log is written to the directory of this run (document `test-runs`,
"A run of e2ed-ai"). Outside the pipeline, start a run first, without a spec, and take `aiRunId` from the printed JSON:

```sh
node -e "require('e2ed/bin/ai')" -- start
```

Then start the dev stand in the background (by the background mode of your tool that runs commands, not by `&` or
`nohup`: the dev stand stops when the process that started it is gone) and wait for its line `[devStand] ready: …`:

```sh
node -e "require('e2ed/bin/ai')" -- script <aiRunId> runLocalDevStand <aiRunId>
```

This runs the project script `autotests/scripts/runLocalDevStand.mjs` (`aiRunId` is given twice: to `e2ed-ai` and to the
script). The dev stand is set up by environment variables, passed by the flag `--env` before the name of the script (it
may be repeated), never by a prefix `NAME=value` of the command (document `test-runs`, "Environment variables"):

```sh
node -e "require('e2ed/bin/ai')" -- script <aiRunId> --env E2ED_AI_DEV_STAND_PORT=3200 runLocalDevStand <aiRunId>
```

- `E2ED_AI_DEV_STAND_PORT`: the port of the dev stand instead of the default port of the project ("Busy port");
- the variables of the project, for example, the one that chooses the backend: see the project additions. A variable
  that chooses the backend is passed both here and to `e2ed-ai test`: otherwise the tests create test data in one
  backend, and the pages read another one.

A variable acts only on the command to which it is passed: pass it again at every restart of the dev stand.

Remember that you started it: you stop it at the end. The script is built on `runDevStand` of e2ed, and its lines
`[devStand] …` are fixed (`<stand>` is the URL and, in parentheses, the description of the dev stand, for example its
backend):

- `starting: <stand>; log: <path>`: the dev stand starts; its output goes to the log `<runDirectory>/devStand.log`.
- `attempt <n> failed: <reason>` and `repair: <command>`: the server did not start; the dev stand repairs itself (if the
  project set a repair) and starts it again.
- `ready: <stand>`: the dev stand is ready.
- `not ready: <reason>; see the log <path>`: the dev stand did not start (exit code 1); read the log.
- `already running: <url> (pid <pid>)`: the dev stand of this run is already working (you started it earlier, for
  example before a context compaction); the command exits at once. Use that dev stand; restart it only if it is
  unhealthy.
- `already running: <stand>, the dev stand of run <aiRunId> (status <status>, pid <pid>); log: <path>`: another run
  works on the same dev stand that you need (the same URL and description); the command exits at once. Use it ("Dev
  stand of another run").
- `stopping the left over dev stand of run <aiRunId> (status <status>, pid <pid>)`: the dev stand of a finished or
  stopped run held the port; it is stopped, and yours starts.
- `port <port> is busy: the dev stand of run <aiRunId> (status <status>, pid <pid>), <stand>; this run needs <stand>`:
  another run works on another dev stand (for example, with another backend). Ask the human what to do ("Busy port").
- `port <port> is busy: not a dev stand of this working copy`: the port is held by another program, or by the dev stand
  of another working copy of the project (a git worktree) or of another project. Ask the human ("Busy port").
- `stopping: <reason>`: the dev stand stops (by a signal, or when its parent process is gone); with the ending
  `waiting for the repair to finish`, it stops only after the running command of repair, which is never interrupted.
- `exited unexpectedly: <reason>; see the log <path>`: the server of the ready dev stand exited (exit code 1); read the
  log and start the dev stand again.

`<runDirectory>/devStand.json` describes the dev stand that this run uses (its own one or the one of another run): the
URL, the description, the path to the log (`logPath`) and, while the dev stand works, the pid. `e2ed-ai test` takes from
it the address that the tests open, so there is nothing to set for the tests.

## Dev stand of another run

A dev stand of another run of this working copy shows the same code, including your changes. But it is not yours:

- its log is in the directory of that run (`logPath` in your `devStand.json`): read it there; if it has no line
  `ready: …` yet, wait for it;
- never stop or restart it; if it needs a restart, ask the human;
- the other run may stop it at any moment, when it ends: if the dev stand is gone, start your own by the same script;
- only one run of e2ed works in a project at a time: `e2ed-ai test` waits while the other run uses it (document
  `test-runs`).

## Busy port

Never stop a dev stand of a working run or a program that is not yours: only the human decides. Tell the human what
holds the port (for a dev stand, its run, status and description; otherwise the process, for example by
`ps -ax -o pid,command`) and ask what to do: wait, let you stop it (`SIGTERM` to the pid of the dev stand stops it with
its server), or start your dev stand on another port. Do not start a second dev stand without asking: it takes a lot of
the resources of the computer.

The variable `E2ED_AI_DEV_STAND_PORT` (`--env E2ED_AI_DEV_STAND_PORT=<port>`, see "Starting") sets the port of the dev
stand instead of the default port of the project. It is needed only to start the dev stand: the tests get the address
from `devStand.json`. A project whose dev stand has no port, or cannot work on another port, says so in its additions to
this document. This is the way to work in several working copies (git worktrees) at once: each needs its own port. Write
the agreed port to the local additions `autotests/ai/dev-stand.local.md` of this working copy (they are not committed
and do not affect the others), for example:

```md
- Start the dev stand of this working copy on port 3200 (the default port is used by another working copy):
  `node -e "require('e2ed/bin/ai')" -- script <aiRunId> --env E2ED_AI_DEV_STAND_PORT=3200 runLocalDevStand <aiRunId>`.
```

A new working copy has no installed dependencies and no local additions of the others: install the dependencies first.

## Options for this computer

`E2ED_AI_DEV_STAND_PORT` and the options `E2ED_AI_*` of the script `runLocalDevStand.mjs` that the project additions of
this document list change how the dev stand works on this computer; they are passed by `--env` ("Starting"). Use an
option only when the dev stand clearly does not work here without it. Then start the dev stand with it from then on, and
write the full command with the date and the reason to `autotests/ai/dev-stand.local.md`.

## Stopping

Stop only the dev stand that you started: stop its background task, or send `SIGTERM` to its process (`pid` in
`devStand.json`). It stops with its server; it also stops by itself when its parent process (your session) is gone.
Outside the pipeline, first stop the dev stand and then finish the run (`e2ed-ai state <aiRunId> set status finished`):
the dev stand of a finished run may be stopped by any other run.

## Reading the log

`devStand.log` has the output of the server, each line with the time (ISO, UTC) at its beginning, the lines
`[devStand] <time> …` of the dev stand itself, and the output of the commands of repair (without the time). The log is
large: search it by the time, a URL or an error, never read it whole.

**A failure of any wait in a test may be a failure of the dev stand**: a navigation, an element that did not appear, a
URL that did not change, a request without an answer, `assertPage`. For each such failure:

1. take the time of the failed action and of the failure from the report (UTC; document `test-runs`, "Reading a
   failure");
2. read the log from a few seconds before the action to the failure;
3. check whether the server was busy or stopped (a compilation, a restart, an error), whether the request of the page
   came to the server, and when it was answered. No lines at all in this window are a sign too: the server answered
   nobody.

The signs of a busy server in the log are different for each framework: see the project additions. A pause of the
server is a defect of the dev stand, not of the test: do not cure it with waits in tests, name it in your report.

## Slow or degraded dev stand

A cold dev stand compiles a page at its first opening, and this may take longer than the navigation timeout: open the
page once (for example, with `curl`) and run the tests again.

When pages are slow or failures are intermittent, check whether a single request is slow by itself: open the slow page
once while no tests run, for example with `curl`.

- It is fast: the slowness comes from concurrent tests, and a restart will not help. Lower the concurrency by an option
  of the pack, if the project has one (document `test-runs`, "Options for this computer").
- It is slow too: the dev stand may be degraded (memory, slow responses). Read the log and restart the dev stand by the
  same script, if it is yours.

## In the AI pipeline

- Phase F0 starts the dev stand of the run, and F13 stops it (only if this run started it).
- If the run uses the dev stand of another run, write this to `notes` of the state.
- If the dev stand cannot start (a busy port, or `not ready: …` with a cause that is not the code of this run), stop and
  ask (playbook, "Questions to a human"). After the answer, start the dev stand again.
- An option that you used goes to the report too, and only the pipeline may add a new option (playbook, "Options for
  this computer").
