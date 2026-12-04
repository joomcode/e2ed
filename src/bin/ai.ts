// eslint-disable-next-line import/no-internal-modules -- without the rest of utils/ai (startup speed of e2ed-ai)
import {runAiCommand} from '../utils/ai/runAiCommand';

/**
 * Arguments of command: this module runs as a script (bin `e2ed-ai`)
 * or is required by `node -e "require('e2ed/bin/ai')" -- <arguments>`.
 */
const args = require.main === module ? process.argv.slice(2) : process.argv.slice(1);

void runAiCommand(args).then((exitCode) => {
  process.exitCode = exitCode;
});
