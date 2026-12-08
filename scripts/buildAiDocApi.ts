/**
 * @file Builds the document `api` of AI pipeline (`ai/api.md` in the package): the public API of `e2ed`
 * for autotests, with signatures and JSDoc taken from the declaration files (`.d.ts`) of the build.
 */

/* eslint-disable max-lines */

import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';

import {
  createParseFunction,
  type OnCommentError,
  type OnCommentParse,
  type OnGlobalError,
  type OnParse,
} from 'parse-statements';

type Comment = Readonly<{end: number; start: number; text: string}>;

type Declaration = Readonly<{
  externalModule: string | undefined;
  filePath: string;
  name: string;
  statement: Statement;
}>;

type Entry = Readonly<{
  jsDoc: JsDoc | undefined;
  localTypes: ReadonlyMap<string, string>;
  members?: readonly Entry[];
  name: string;
  signature: string;
}>;

type JsDoc = Readonly<{description: string; examples: readonly string[]}>;

type ModuleExport = Readonly<{
  exportedName: string;
  externalModule: string | undefined;
  filePath: string;
  name: string;
}>;

type ParseContext = {
  readonly comments: Comment[];
  readonly statements: {end: number; start: number}[];
};

type Section = Readonly<{entries: readonly Entry[]; intro: string; title: string}>;

type Statement = Readonly<{jsDoc: string | undefined; text: string}>;

/**
 * Directory of `e2ed` in the build (the script runs from `./build`).
 */
const e2edDirectory = join(__dirname, 'node_modules', 'e2ed');

/**
 * Modules of `e2ed/utils` that are useful for autotests (the other utilities are internal tools of `e2ed`).
 */
const utilsModules: readonly string[] = [
  './asserts',
  './distanceBetweenSelectors',
  './document',
  './input',
  './log',
  './pageObjects',
  './promise',
  './request',
  './viewport',
];

/**
 * Length of the part of source shown in a parsing error.
 */
const errorSourceLength = 80;

const errors: string[] = [];

/**
 * Throws an error of parsing declaration file.
 */
const throwParseError = (message: string, source: string, index: number): never => {
  throw new Error(
    `${message} in declarations at ${JSON.stringify(source.slice(index, index + errorSourceLength))}`,
  );
};

const onCommentError: OnCommentError<ParseContext> = (_context, source, {start}) =>
  throwParseError('Cannot find the end of comment or string', source, start);

// eslint-disable-next-line @typescript-eslint/max-params
const onCommentParse: OnCommentParse<ParseContext> = ({comments}, source, {start}, {end}) => {
  comments.push({end, start, text: source.slice(start, end)});
};

// eslint-disable-next-line @typescript-eslint/max-params
const onGlobalError: OnGlobalError<ParseContext> = (_context, source, message, index) =>
  throwParseError(message, source, index);

const onStatementError: OnParse<ParseContext> = (_context, source, ...tokens) =>
  throwParseError('Cannot find the end of statement', source, tokens[0].start);

const onStatementParse: OnParse<ParseContext> = ({statements}, source, ...tokens) => {
  const lastToken = tokens[tokens.length - 1];

  if (lastToken === undefined) {
    throwParseError('Statement has no tokens', source, 0);
  } else {
    statements.push({end: lastToken.end, start: tokens[0].start});
  }
};

/**
 * Get named group of regexp match (throws, if there is no such group).
 */
const getGroup = (match: RegExpExecArray, name: string): string => {
  const group = match.groups?.[name];

  if (group === undefined) {
    throw new Error(`No group "${name}" in match of ${String(match[0])}`);
  }

  return group;
};

/**
 * Parser of declaration files (`.d.ts`) emitted by `tsc`. Top-level statements start at the beginning of a line;
 * a block (class, interface, enum, namespace) ends with `}` on its own line, any other statement ends with `;`
 * at the end of a line, if the next line does not continue it (is not indented and does not start with a closing
 * bracket or a type operator). Members of a class or an object type are parsed the same way after dedenting.
 */
const parseDeclarations = createParseFunction<ParseContext>({
  comments: [
    {onError: onCommentError, tokens: ["'", "(?<=(?:^|[^\\\\])(?:\\\\\\\\)*)'"]},
    {onError: onCommentError, tokens: ['"', '(?<=(?:^|[^\\\\])(?:\\\\\\\\)*)"']},
    {onError: onCommentError, tokens: ['`', '(?<=(?:^|[^\\\\])(?:\\\\\\\\)*)`']},
    {onError: onCommentError, tokens: ['\\/\\/', '$']},
    {onError: onCommentError, onParse: onCommentParse, tokens: ['\\/\\*', '\\*\\/']},
  ],
  onError: onGlobalError,
  statements: [
    {
      canIncludeComments: true,
      onError: onStatementError,
      onParse: onStatementParse,
      shouldSearchBeforeComments: true,
      tokens: [
        '^(?:export )?(?:declare )?(?:abstract )?(?:class|interface|(?:const )?enum|namespace)\\b',
        '^\\}$',
      ],
    },
    {
      canIncludeComments: true,
      onError: onStatementError,
      onParse: onStatementParse,
      shouldSearchBeforeComments: true,
      tokens: ['^[\\w$#\\[]', ';$(?!\\n[\\t )\\]}>|&])'],
    },
  ],
});

/**
 * Parses source of declarations to statements with their JSDoc comments.
 */
const getStatements = (source: string): readonly Statement[] => {
  const context: ParseContext = {comments: [], statements: []};

  parseDeclarations(context, source);

  return context.statements.map(({end, start}) => {
    const comment = context.comments.findLast((someComment) => someComment.end <= start);
    const isJsDoc =
      comment !== undefined &&
      comment.text.startsWith('/**') &&
      source.slice(comment.end, start).trim() === '';

    return {jsDoc: isJsDoc ? comment.text : undefined, text: source.slice(start, end)};
  });
};

/**
 * Parses JSDoc comment to description and examples (other tags are ignored).
 */
const parseJsDoc = (jsDoc: string | undefined): JsDoc | undefined => {
  if (jsDoc === undefined) {
    return undefined;
  }

  const lines = jsDoc
    .slice('/**'.length, -'*/'.length)
    .split('\n')
    .map((line) => line.replace(/^\s*\* ?/, ''));
  const description: string[] = [];
  const examples: string[][] = [];
  let currentExample: string[] | undefined;
  let isInTag = false;

  for (const line of lines) {
    const tagMatch = /^@(?<tag>\w+)\s*(?<rest>.*)$/.exec(line);

    if (tagMatch !== null) {
      isInTag = true;
      currentExample =
        getGroup(tagMatch, 'tag') === 'example' ? [getGroup(tagMatch, 'rest')] : undefined;

      if (currentExample !== undefined) {
        examples.push(currentExample);
      }
    } else if (!isInTag) {
      description.push(line.trim());
    } else {
      currentExample?.push(line);
    }
  }

  return {
    description: description.filter(Boolean).join(' '),
    examples: examples.map((example) => example.join('\n').trim()).filter(Boolean),
  };
};

const statementsCache = new Map<string, readonly Statement[]>();

/**
 * Reads statements of declaration file (once for each file).
 */
const readStatements = (filePath: string): readonly Statement[] => {
  let statements = statementsCache.get(filePath);

  if (statements === undefined) {
    statements = getStatements(readFileSync(filePath, 'utf8'));
    statementsCache.set(filePath, statements);
  }

  return statements;
};

/**
 * Resolves module specifier from declaration file to the path of declaration file of this module.
 */
const resolveModule = (fromFilePath: string, specifier: string): string => {
  const modulePath = join(dirname(fromFilePath), specifier);

  for (const filePath of [`${modulePath}.d.ts`, join(modulePath, 'index.d.ts')]) {
    if (existsSync(filePath)) {
      return filePath;
    }
  }

  throw new Error(`Cannot resolve module "${specifier}" from "${fromFilePath}"`);
};

/**
 * Get runtime exports (not type exports) re-exported by declaration file from other modules.
 */
const getModuleExports = (filePath: string): readonly ModuleExport[] => {
  const moduleExports: ModuleExport[] = [];

  for (const {text} of readStatements(filePath)) {
    const match = /^export \{(?<names>[^}]*)\} from '(?<specifier>[^']+)';$/.exec(text);

    if (match === null) {
      continue;
    }

    const specifier = getGroup(match, 'specifier');
    const isExternal = !specifier.startsWith('.');

    for (const part of getGroup(match, 'names').split(',')) {
      const [name = '', exportedName = name] = part.trim().split(/\s+as\s+/);

      if (name !== '' && !name.startsWith('type ')) {
        moduleExports.push({
          exportedName,
          externalModule: isExternal ? specifier : undefined,
          filePath: isExternal ? '' : resolveModule(filePath, specifier),
          name,
        });
      }
    }
  }

  return moduleExports;
};

/**
 * Finds declaration of the name in declaration file, following re-exports.
 */
const findDeclaration = (filePath: string, name: string): Declaration => {
  const declarationRegExp = new RegExp(
    `^(?:export )?declare (?:abstract )?(?:class|const|function|let) ${name}\\b`,
  );
  const statement = readStatements(filePath).find(({text}) => declarationRegExp.test(text));

  if (statement !== undefined) {
    return {externalModule: undefined, filePath, name, statement};
  }

  const reExport = getModuleExports(filePath).find(({exportedName}) => exportedName === name);

  if (reExport === undefined) {
    throw new Error(`Cannot find declaration of "${name}" in "${filePath}"`);
  }

  if (reExport.externalModule !== undefined) {
    const {externalModule} = reExport;

    return {externalModule, filePath, name, statement: {jsDoc: undefined, text: ''}};
  }

  return findDeclaration(reExport.filePath, reExport.name);
};

/**
 * Collapses all whitespace sequences of code to single spaces.
 */
const collapseSpaces = (code: string): string =>
  code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/([<([{]) /g, '$1')
    .replace(/ ([>)\]}])/g, '$1')
    .replace(/;\}/g, '}')
    .replace(/,([>)\]}])/g, '$1')
    .replace(/\(this: [^,()]+(?:, |(?=\)))/g, '(')
    .replace(/([(,] ?)\{[^{}]*\}(\??: )/g, '$1options$2')
    .trim();

/**
 * Get index of the bracket that closes the bracket at the start index (or `-1`, if there is no such bracket).
 */
const getClosingBracketIndex = (code: string, startIndex: number): number => {
  let depth = 0;

  for (let index = startIndex; index < code.length; index += 1) {
    const char = code[index] ?? '';

    if (code.startsWith('=>', index)) {
      index += 1;
    } else if ('<([{'.includes(char)) {
      depth += 1;
    } else if ('>)]}'.includes(char)) {
      depth -= 1;

      if (depth === 0) {
        return index;
      }
    }
  }

  return -1;
};

/**
 * Get readable signature by name and type: `name(a: A): R` for a type of a single function, else `name: Type`.
 */
const getSignature = (name: string, type: string): string => {
  const genericsEnd = type.startsWith('<') ? getClosingBracketIndex(type, 0) : -1;
  const parametersStart = genericsEnd + 1;

  if (type[parametersStart] === '(') {
    const parametersEnd = getClosingBracketIndex(type, parametersStart);

    if (parametersEnd > 0 && type.startsWith(' => ', parametersEnd + 1)) {
      const returnType = type.slice(parametersEnd + ' => '.length + 1);

      if (getClosingBracketIndex(`(${returnType})`, 0) === returnType.length + 1) {
        return `${name}${type.slice(0, parametersEnd + 1)}: ${returnType}`;
      }
    }
  }

  return `${name}: ${type}`;
};

/**
 * Get local (not exported) type aliases of declaration file, by their names.
 */
const getLocalTypes = (filePath: string): ReadonlyMap<string, string> => {
  const localTypes = new Map<string, string>();

  for (const {text} of readStatements(filePath)) {
    const match = /^(?:declare )?type (?<name>\w+)/.exec(text);

    if (match !== null) {
      localTypes.set(getGroup(match, 'name'), collapseSpaces(text.slice(0, -1)));
    }
  }

  return localTypes;
};

/**
 * Get local types used by the code (directly or through other local types), in the order of use.
 */
const getUsedLocalTypes = (
  code: string,
  localTypes: ReadonlyMap<string, string>,
): Map<string, string> => {
  const usedLocalTypes = new Map<string, string>();
  const codes = [code];

  // `codes` grows during the iteration: `for-of` visits the added items too
  for (const someCode of codes) {
    for (const [identifier] of someCode.matchAll(/\b[A-Z]\w*\b/g)) {
      const definition = localTypes.get(identifier);

      if (definition !== undefined && !usedLocalTypes.has(identifier)) {
        usedLocalTypes.set(identifier, definition);
        codes.push(definition);
      }
    }
  }

  return usedLocalTypes;
};

/**
 * Get entry of the document by statement of declaration (of a value or a member).
 */
const getEntry = (
  statement: Statement,
  localTypes: ReadonlyMap<string, string>,
  context: string,
): Entry => {
  const code = collapseSpaces(statement.text.replace(/;$/, ''));
  const match =
    /^(?:export )?declare (?:const|let) (?<name>[\w$]+): (?<type>.+)$/.exec(code) ??
    /^(?:readonly )?(?<name>[\w$]+\??): (?<type>.+)$/.exec(code);
  const signature =
    match === null
      ? code.replace(/^(?:export )?declare function /, '')
      : getSignature(getGroup(match, 'name'), getGroup(match, 'type'));
  const name = /[\w$]+/.exec(signature)?.[0] ?? signature;
  const jsDoc = parseJsDoc(statement.jsDoc);

  if ((jsDoc === undefined || jsDoc.description === '') && !code.startsWith('constructor(')) {
    errors.push(`No JSDoc description for ${context}: ${code}`);
  }

  return {jsDoc, localTypes: getUsedLocalTypes(signature, localTypes), name, signature};
};

/**
 * Get statements of the members of class or object type by the code of its body (between braces).
 */
const getMembers = (body: string): readonly Statement[] =>
  getStatements(body.replace(/^ {4}/gm, '')).filter(
    ({text}) => !/^(?:private|protected) /.test(text),
  );

/**
 * Get entries of the class: the class itself and its public members.
 */
const getClassEntries = ({filePath, name, statement}: Declaration): readonly Entry[] => {
  const header = collapseSpaces(statement.text.slice(0, statement.text.indexOf('{\n'))).replace(
    /^(?:export )?declare /,
    '',
  );
  const body = statement.text.slice(statement.text.indexOf('{\n') + 2, -1);
  const localTypes = getLocalTypes(filePath);
  const classEntry = getEntry({jsDoc: statement.jsDoc, text: header}, localTypes, `class ${name}`);
  const members = getMembers(body).map((member) => {
    const entry = getEntry(member, localTypes, `member of class ${name}`);

    return {...entry, signature: collapseSpaces(member.text.replace(/;$/, ''))};
  });

  return [{...classEntry, members, name, signature: header}];
};

/**
 * Get entries of the exports of the module (by the declaration file of its index).
 */
const getModuleEntries = (
  indexFilePath: string,
  filter: (moduleExport: ModuleExport) => boolean = () => true,
): readonly Entry[] =>
  getModuleExports(indexFilePath)
    .filter(filter)
    .flatMap(({exportedName, externalModule, filePath, name}) => {
      const declaration: Declaration =
        externalModule === undefined
          ? findDeclaration(filePath, name)
          : {externalModule, filePath, name, statement: {jsDoc: undefined, text: ''}};

      if (declaration.externalModule !== undefined) {
        const description = `Re-export of \`${declaration.name}\` from \`${declaration.externalModule}\` (see its documentation).`;

        return [
          {
            jsDoc: {description, examples: []},
            localTypes: new Map(),
            name: exportedName,
            signature: exportedName,
          },
        ];
      }

      if (/^(?:export )?declare (?:abstract )?class\b/.test(declaration.statement.text)) {
        return getClassEntries(declaration);
      }

      const entry = getEntry(
        declaration.statement,
        getLocalTypes(declaration.filePath),
        `export "${exportedName}"`,
      );

      return [{...entry, name: exportedName}];
    });

/**
 * Get entries of the members of exported object type (like matchers of `expect`).
 */
const getTypeMembersEntries = (filePath: string, typeName: string): readonly Entry[] => {
  const statement = readStatements(filePath).find(({text}) =>
    text.startsWith(`export type ${typeName}`),
  );

  if (statement === undefined) {
    throw new Error(`Cannot find type "${typeName}" in "${filePath}"`);
  }

  const body = statement.text.slice(
    statement.text.indexOf('{\n') + 2,
    statement.text.lastIndexOf('\n}'),
  );
  const localTypes = getLocalTypes(filePath);

  return getMembers(body).map((member) =>
    getEntry(member, localTypes, `member of type ${typeName}`),
  );
};

/**
 * Get code span (in Markdown) for the code.
 */
const getCodeSpan = (code: string): string =>
  code.includes('`') ? `\`\` ${code} \`\`` : `\`${code}\``;

/**
 * Renders entry of the document as an item of Markdown list.
 */
const renderEntry = ({jsDoc, localTypes, members = [], signature}: Entry): string => {
  const lines = [`- ${getCodeSpan(signature)}`];

  if (jsDoc !== undefined && jsDoc.description !== '') {
    lines.push(jsDoc.description);
  }

  for (const definition of localTypes.values()) {
    lines.push(getCodeSpan(definition));
  }

  for (const example of jsDoc?.examples ?? []) {
    lines.push('Example:', '```ts', ...example.split('\n'), '```');
  }

  lines.push(...members.map(renderEntry));

  return lines
    .map((line, index) => (index === 0 ? line : `  ${line}`.replace(/\n/g, '\n  ').trimEnd()))
    .join('\n')
    .replace(/\n {2,}\n/g, '\n\n');
};

type PlaywrightMatchers = Readonly<{
  playwrightFunctionMethods: readonly string[];
  playwrightObjectMethods: readonly string[];
  playwrightValueMethods: readonly string[];
}>;

/**
 * Get names of Playwright's matchers available in `expect` of `e2ed` (for values and for Playwright objects).
 */
const getPlaywrightMatchers = (): PlaywrightMatchers => {
  const modulePath = join(e2edDirectory, 'utils', 'expect', 'playwrightMethods.js');

  // eslint-disable-next-line global-require, import/no-dynamic-require
  return require(modulePath) as PlaywrightMatchers;
};

/**
 * Get list of names as code spans (in Markdown).
 */
const getNamesList = (names: readonly string[]): string =>
  names.map((name) => `\`${name}\``).join(', ');

/**
 * Get all sections of the document.
 */
const getSections = (): readonly Section[] => {
  const expectTypesPath = join(e2edDirectory, 'utils', 'expect', 'types.d.ts');
  const playwrightMatchers = getPlaywrightMatchers();

  return [
    {
      entries: getModuleEntries(join(e2edDirectory, 'index.d.ts')),
      intro: 'Tests, steps, pages, routes, expectations and the context of a test.',
      title: '`e2ed`',
    },
    {
      entries: getModuleEntries(join(e2edDirectory, 'actions', 'index.d.ts')),
      intro: 'Actions: each of them is a step in the report, with the description of its selector.',
      title: '`e2ed/actions`',
    },
    {
      entries: getClassEntries(
        findDeclaration(join(e2edDirectory, 'utils', 'selectors', 'Selector.d.ts'), 'Selector'),
      ),
      intro:
        'Selectors are built by the locator functions of the project (over `createSelectorFunction` from `e2ed/selectors`) and by the methods below. Lazy properties and methods that return a promise (`count`, `exists`, `textContent`, `getAttribute(…)`, …) read the state of the page; passed to a matcher of e2ed in `expect` without `await`, they are read again and again until the check passes or `assertionTimeout` expires.',
      title: '`Selector`',
    },
    {
      entries: [
        ...getTypeMembersEntries(expectTypesPath, 'NonSelectorAdditionalMatchers'),
        ...getTypeMembersEntries(expectTypesPath, 'SelectorMatchers'),
      ],
      intro: `Matchers of e2ed in \`expect(actual, description)\`. With a lazy property of a selector as \`actual\` (not awaited), they are retried until the check passes or \`assertionTimeout\` expires; \`toBeInViewport\` and \`toMatchScreenshot\` take the selector itself. Matchers of Playwright for values are also available, with their signatures, but they check the value once, without retries: ${getNamesList(playwrightMatchers.playwrightValueMethods)}. Matchers of Playwright for functions (${getNamesList(playwrightMatchers.playwrightFunctionMethods)}) are not in the types of e2ed: do not use them. Matchers of Playwright for its objects (${getNamesList(playwrightMatchers.playwrightObjectMethods)}) do not work with selectors of e2ed (\`expect(selector, …).toBeVisible()\` fails): check a lazy property of the selector with a matcher of e2ed instead (\`expect(selector.visible, …).ok()\`).`,
      title: 'Matchers of `expect`',
    },
    {
      entries: getModuleEntries(join(e2edDirectory, 'utils', 'index.d.ts'), ({filePath}) =>
        utilsModules.some(
          (module) =>
            filePath === resolveModule(join(e2edDirectory, 'utils', 'index.d.ts'), module),
        ),
      ),
      intro:
        'Utilities for autotests (`e2ed/utils` has other exports too: internal tools of e2ed).',
      title: '`e2ed/utils` (for autotests)',
    },
  ];
};

/**
 * Renders the whole document.
 */
const renderDocument = (sections: readonly Section[]): string => {
  const {version} = JSON.parse(readFileSync(join(e2edDirectory, 'package.json'), 'utf8')) as {
    version: string;
  };
  const lines = [
    '# API of e2ed',
    '',
    `The public API of e2ed ${version} for autotests, generated from its declaration files: a signature and a description for each export. A \`type\` line under an entry defines a type used in its signature; other types are declared in \`node_modules/e2ed\` (mostly in \`types\`): read them there when a detail matters.`,
  ];

  for (const {entries, intro, title} of sections) {
    lines.push('', `## ${title}`, '', intro, '', ...entries.map(renderEntry));
  }

  return `${lines.join('\n')}\n`;
};

const document = renderDocument(getSections());

if (errors.length > 0) {
  throw new Error(`Cannot build document "api":\n${errors.join('\n')}`);
}

writeFileSync(join(e2edDirectory, 'ai', 'api.md'), document);
