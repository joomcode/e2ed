import type {ProjectSettings} from '../projectSettings';

/**
 * Get type of steps.
 */
export type GetSteps<Settings extends ProjectSettings> = keyof Settings['stepTokens'];
