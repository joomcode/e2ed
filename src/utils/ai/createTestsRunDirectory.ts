import {join} from 'node:path';

import {createDirectory} from './createDirectory';
import {readAiState} from './readAiState';

type Return = Readonly<{number: number; testsRunDirectory: string}>;

const numberLength = 2;

/**
 * Creates directory `tests-<number>` of a new tests run in the directory of AI pipeline run and returns its number.
 * The number belongs to the process that has created the directory, so two tests runs never get the same one:
 * the previous run may be not in the state yet (it is being recorded right now, or it was killed).
 * @internal
 */
export const createTestsRunDirectory = (runDirectory: string): Return => {
  for (let number = readAiState(runDirectory).testsRuns.length + 1; ; number += 1) {
    const testsRunDirectory = join(
      runDirectory,
      `tests-${String(number).padStart(numberLength, '0')}`,
    );

    if (createDirectory(testsRunDirectory)) {
      return {number, testsRunDirectory};
    }
  }
};
