import {copyFileSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

import {getAiDocument} from '../getAiDocument';
import {getAiDocumentNames} from '../getAiDocumentNames';
import {writeChangesPatch} from '../git';

import {collectData} from './collectData';
import {ENVIRONMENT_FILE_NAME, STARTS_DIRECTORY_NAME} from './constants';
import {getEnvironment} from './getEnvironment';
import {getGitEnvironment} from './getGitEnvironment';

import type {AiRunGitEnvironment, AiState} from '../../../types/internal';

type Options = Readonly<{
  absoluteSpecPath: string;
  isResumed: boolean;
  projectDirectory: string;
  runDirectory: string;
  state: AiState;
}>;

const numberLength = 2;

/**
 * Writes snapshot of the conditions, in which AI pipeline run is started or continued, to the next directory
 * `starts/<number>` in the directory of the run: the environment, the spec, all documents of the pipeline
 * with their layers and the changes of the project that already exist (if any).
 * Returns path to the snapshot, relative to the directory of the run.
 * @internal
 */
export const writeStartSnapshot = ({
  absoluteSpecPath,
  isResumed,
  projectDirectory,
  runDirectory,
  state,
}: Options): string | undefined => {
  let snapshotPath: string | undefined;

  collectData(runDirectory, 'snapshot of the start', () => {
    const startsDirectory = join(runDirectory, STARTS_DIRECTORY_NAME);

    mkdirSync(startsDirectory, {recursive: true});

    const number = String(readdirSync(startsDirectory).length + 1).padStart(numberLength, '0');
    const snapshotDirectory = join(startsDirectory, number);

    mkdirSync(snapshotDirectory);

    snapshotPath = `${STARTS_DIRECTORY_NAME}/${number}`;

    let git: AiRunGitEnvironment | undefined;

    collectData(runDirectory, `${snapshotPath}: state of git`, () => {
      git = getGitEnvironment(projectDirectory);
    });

    collectData(runDirectory, `${snapshotPath}/${ENVIRONMENT_FILE_NAME}`, () =>
      writeFileSync(
        join(snapshotDirectory, ENVIRONMENT_FILE_NAME),
        `${JSON.stringify({...getEnvironment(state, isResumed), git}, null, 2)}\n`,
      ),
    );

    collectData(runDirectory, `${snapshotPath}/spec.feature`, () =>
      copyFileSync(absoluteSpecPath, join(snapshotDirectory, 'spec.feature')),
    );

    const documentsDirectory = join(snapshotDirectory, 'documents');

    mkdirSync(documentsDirectory);

    for (const name of getAiDocumentNames()) {
      collectData(runDirectory, `${snapshotPath}/documents/${name}.md`, () =>
        writeFileSync(
          join(documentsDirectory, `${name}.md`),
          getAiDocument(projectDirectory, name),
        ),
      );
    }

    if (git !== undefined) {
      collectData(runDirectory, `${snapshotPath}/changes.patch`, () => {
        const patchPath = join(snapshotDirectory, 'changes.patch');

        writeChangesPatch({baseCommit: 'HEAD', isBinary: true, patchPath, projectDirectory});

        if (statSync(patchPath).size === 0) {
          rmSync(patchPath);
        }
      });
    }
  });

  return snapshotPath;
};
