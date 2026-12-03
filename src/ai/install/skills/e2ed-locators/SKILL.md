---
name: e2ed-locators
description: Rules of placing locators (test ids) in the code of application for e2ed autotests. Use it when adding or changing locators in application code, or when autotests need new locators.
---

The rules come from e2ed of the application project you are working on
(the directory with `autotests` directory, where e2ed is installed; for example, the project of the edited files).
Run this command from the directory of this project:

```sh
cd "<directory of the project>" && node -e "require('e2ed/bin/ai')" -- doc locators
```

Then follow the printed document exactly.
If the command fails because module `e2ed/bin/ai` is not found or not exported,
e2ed in this project is not installed or is older than 0.22.1: tell the user to update e2ed.
