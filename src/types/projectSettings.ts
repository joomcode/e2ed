import type {StepTokens} from './codeReport';

/**
 * Common static project settings (general for all packs).
 */
export type ProjectSettings = Readonly<{
  allFeatureFileGlobs: readonly string[];
  allTestFileGlobs: readonly string[];
  dockerImage: string | null;
  pathToTsConfigFromRoot: string;
  stepTokens: StepTokens | null;
  testIdentifierKey: Readonly<Record<string, string>>;
}>;
