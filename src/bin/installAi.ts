// eslint-disable-next-line import/no-internal-modules -- without the rest of utils/ai (startup speed)
import {installAi} from '../utils/ai/installAi';

process.exitCode = installAi(process.argv.slice(2));
