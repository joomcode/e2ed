---
name: e2ed-ai
description: AI pipeline of e2ed, which writes e2ed autotests by Gherkin spec (.feature file). Use it when asked to write, implement or update autotests by a .feature spec.
argument-hint: <path to .feature file>
---

The argument of this skill is the path to the Gherkin spec (`.feature` file).
If the path is not given, ask the user for it (do not search for specs yourself).

All instructions of the pipeline come from e2ed of the project of this spec.
Run this command from the directory of the spec file:

```sh
cd "<directory of the spec file>" && node -e "require('e2ed/bin/ai')" -- doc e2ed-ai
```

Then follow the printed document exactly.
If the command fails because module `e2ed/bin/ai` is not found or not exported,
e2ed in the project of this spec is not installed or is older than 0.22.1: tell the user to update e2ed.
