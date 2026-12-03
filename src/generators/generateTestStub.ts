import type {TestMetaPlaceholder, TestOptions} from '../types/internal';

type Options<TestMeta> = Readonly<{
  kindMap?: Readonly<Record<string, string>>;
  name: string;
  options: TestOptions<TestMeta>;
  steps?: readonly Step[];
}>;

type Step = Readonly<{definition: string; kind: string}>;

/**
 * Get string literal in single quotes for the string value.
 */
const getStringLiteral = (value: string): string =>
  `'${JSON.stringify(value).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'")}'`;

/**
 * Generates source code of test stub with the specified name, options and empty steps.
 * The kind of step is replaced by its value from `kindMap`, if any.
 */
export const generateTestStub = <TestMeta = TestMetaPlaceholder>({
  kindMap = {'*': 'Star'},
  name,
  options,
  steps = [],
}: Options<TestMeta>): string => {
  const getStepName = (kind: string): string =>
    (Object.hasOwn(kindMap, kind) ? kindMap[kind] : undefined) ?? kind;

  const stepNames = [...new Set(steps.map(({kind}) => getStepName(kind)))].sort();
  const imports = ["import {test} from 'autotests';"];

  if (stepNames.length > 0) {
    imports.push(`import {${stepNames.join(', ')}} from 'e2ed';`);
  }

  const testStart = `test(${getStringLiteral(name)}, ${JSON.stringify(options)}, async () => {`;
  const stepsCode = steps
    .map(
      ({definition, kind}) =>
        `  await ${getStepName(kind)}(${getStringLiteral(definition)}, async () => {});`,
    )
    .join('\n\n');

  const testCode = steps.length === 0 ? `${testStart}});` : `${testStart}\n${stepsCode}\n});`;

  return `${imports.join('\n')}\n\n${testCode}\n`;
};
