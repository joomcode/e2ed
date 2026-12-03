import {runAiCommand} from '../utils/ai';

/**
 * Arguments of command: this module runs as a script (bin `e2ed-ai`)
 * or is required by `node -e "require('e2ed/bin/ai')" -- <arguments>`.
 */
const args = require.main === module ? process.argv.slice(2) : process.argv.slice(1);

void runAiCommand(args).then((exitCode) => {
  process.exitCode = exitCode;
});
