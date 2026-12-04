import type {TestMetaPlaceholder, TestOptions} from '../types/internal';

type Options<TestMeta> = Readonly<{
  kindMap?: Readonly<Record<string, string>>;
  name: string;
  options: TestOptions<TestMeta>;
  stepBody?: string;
  steps?: readonly Step[];
}>;

type Step = Readonly<{definition: string; kind: string}>;

/**
 * Get string literal in single quotes for the string value.
 */
const getStringLiteral = (value: string): string =>
  `'${JSON.stringify(value).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'")}'`;

/**
 * Code of the body of a step callback: `stepBody` (indented, on its own lines), or empty body for empty `stepBody`.
 */
const getStepBodyCode = (stepBody: string): string =>
  stepBody === ''
    ? '{}'
    : `{\n${stepBody
        .split('\n')
        .map((line) => (line === '' ? '' : `    ${line}`))
        .join('\n')}\n  }`;

/**
 * Generates source code of test stub with the specified name, options and steps.
 * The body of each step callback is `stepBody` (by default, a comment that the step is not implemented yet:
 * unlike an empty function, it does not trigger lint warnings); the empty `stepBody` gives empty callbacks.
 * The kind of step is replaced by its value from `kindMap`, if any.
 */
export const generateTestStub = <TestMeta = TestMetaPlaceholder>({
  kindMap = {'*': 'Star'},
  name,
  options,
  stepBody = '/* not implemented */',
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
        `  await ${getStepName(kind)}(${getStringLiteral(definition)}, async () => ${getStepBodyCode(stepBody)});`,
    )
    .join('\n\n');

  const testCode = steps.length === 0 ? `${testStart}});` : `${testStart}\n${stepsCode}\n});`;

  return `${imports.join('\n')}\n\n${testCode}\n`;
};
