/* eslint-disable @typescript-eslint/no-magic-numbers, max-lines */

import {test} from 'autotests';
import {expect} from 'e2ed';
import {generateTestStub} from 'e2ed/generators';
import {getCamelCaseFileName} from 'e2ed/utils';

const longLatinText = 'x'.repeat(300);
const longCyrillicWord = 'Ж'.repeat(150);
const longCyrillicText = `тест ${'слово '.repeat(60)}`;

const trickyStrings = [
  "it's",
  'say "hi"',
  'it\'s "both"',
  'back\\slash \\" and \\\'',
  'new\nline\ttab\u2028',
  '`backtick` and ${',
  '',
];

const getStepDefinitionLiteral = (stub: string): string =>
  stub.slice(
    stub.indexOf('await Given(') + 'await Given('.length,
    stub.indexOf(', async () => {})'),
  );

const evaluateLiteral = (literal: string): unknown => {
  // eslint-disable-next-line @typescript-eslint/no-implied-eval, no-new-func
  const getValue = new Function(`return ${literal};`) as () => unknown;

  return getValue();
};

// eslint-disable-next-line max-lines-per-function
test('Functions for generating test stubs work correctly', {meta: {testId: '45'}}, async () => {
  await expect(
    getCamelCaseFileName(
      'Добавление в корзину с карточки товара кладёт выбранные варианты в корзину',
    ),
    'getCamelCaseFileName keeps Cyrillic words',
  ).eql('добавлениеВКорзинуСКарточкиТовараКладётВыбранныеВариантыВКорзину');

  await expect(
    getCamelCaseFileName('Search by image: upload JPEG (5 MB)'),
    'getCamelCaseFileName splits words by punctuation and capitalizes acronyms as words',
  ).eql('searchByImageUploadJpeg5Mb');

  await expect(
    getCamelCaseFileName('iPhone 15 Pro — купить'),
    'getCamelCaseFileName splits words by case boundaries',
  ).eql('iPhone15ProКупить');

  await expect(
    getCamelCaseFileName('HTMLPage loaded'),
    'getCamelCaseFileName splits acronym before capitalized word',
  ).eql('htmlPageLoaded');

  await expect(
    getCamelCaseFileName('a/b\\c:d*e?f"g<h>i|j'),
    'getCamelCaseFileName removes characters forbidden in file names',
  ).eql('aBCDEFGHIJ');

  await expect(getCamelCaseFileName('emoji 🚀 test 👨‍👩‍👧'), 'getCamelCaseFileName removes emoji').eql(
    'emojiTest',
  );

  await expect(
    getCamelCaseFileName('e\u0301clair'),
    'getCamelCaseFileName normalizes text to NFC',
  ).eql('\u00E9clair');

  await expect(
    [getCamelCaseFileName('con'), getCamelCaseFileName('COM1'), getCamelCaseFileName('Con: test')],
    'getCamelCaseFileName does not return names reserved in Windows',
  ).eql(['con_', 'com1_', 'conTest']);

  await expect(
    [getCamelCaseFileName(''), getCamelCaseFileName('  --- !!! ---  ')],
    'getCamelCaseFileName returns default name for text without letters and digits',
  ).eql(['test', 'test']);

  await expect(
    Buffer.byteLength(getCamelCaseFileName(longLatinText)),
    'getCamelCaseFileName cuts too long first Latin word to 200 bytes',
  ).eql(200);

  await expect(
    getCamelCaseFileName(longCyrillicWord),
    'getCamelCaseFileName cuts too long first Cyrillic word by whole characters',
  ).eql('ж'.repeat(100));

  const longCyrillicFileName = getCamelCaseFileName(longCyrillicText);

  await expect(
    Buffer.byteLength(longCyrillicFileName) <= 200 && longCyrillicFileName.endsWith('Слово'),
    'getCamelCaseFileName keeps only whole words that fit into 200 bytes',
  ).ok();

  await expect(
    getCamelCaseFileName('Search by image: upload JPEG (5 MB)'),
    'getCamelCaseFileName returns the same name for the same text',
  ).eql(getCamelCaseFileName('Search by image: upload JPEG (5 MB)'));

  await expect(
    generateTestStub({
      name: 'Search by image',
      options: {meta: {testId: '46'}},
      steps: [
        {definition: 'Main page is opened', kind: 'Given'},
        {definition: 'Upload an image', kind: 'When'},
        {definition: 'Search results are shown', kind: 'Then'},
        {definition: 'Upload another image', kind: 'When'},
      ],
    }),
    'generateTestStub generates test with steps and imports only used steps',
  ).eql(
    [
      "import {test} from 'autotests';",
      "import {Given, Then, When} from 'e2ed';",
      '',
      'test(\'Search by image\', {"meta":{"testId":"46"}}, async () => {',
      "  await Given('Main page is opened', async () => {",
      '    /* not implemented */',
      '  });',
      '',
      "  await When('Upload an image', async () => {",
      '    /* not implemented */',
      '  });',
      '',
      "  await Then('Search results are shown', async () => {",
      '    /* not implemented */',
      '  });',
      '',
      "  await When('Upload another image', async () => {",
      '    /* not implemented */',
      '  });',
      '});',
      '',
    ].join('\n'),
  );

  await expect(
    generateTestStub({name: 'Empty', options: {meta: {testId: '47'}}}),
    'generateTestStub generates test without steps',
  ).eql(
    [
      "import {test} from 'autotests';",
      '',
      'test(\'Empty\', {"meta":{"testId":"47"}}, async () => {});',
      '',
    ].join('\n'),
  );

  await expect(
    generateTestStub({
      name: 'Custom',
      options: {meta: {testId: '48'}, testTimeout: 30_000},
      stepBody: '',
      steps: [
        {definition: 'a', kind: '*'},
        {definition: 'b', kind: 'CustomStep'},
        {definition: 'c', kind: '*'},
      ],
    }),
    'generateTestStub replaces "*" with "Star" by default and keeps custom steps',
  ).eql(
    [
      "import {test} from 'autotests';",
      "import {CustomStep, Star} from 'e2ed';",
      '',
      'test(\'Custom\', {"meta":{"testId":"48"},"testTimeout":30000}, async () => {',
      "  await Star('a', async () => {});",
      '',
      "  await CustomStep('b', async () => {});",
      '',
      "  await Star('c', async () => {});",
      '});',
      '',
    ].join('\n'),
  );

  await expect(
    generateTestStub({
      kindMap: {Given: 'Дано'},
      name: 'Custom kind map',
      options: {meta: {testId: '49'}},
      stepBody: '',
      steps: [
        {definition: 'a', kind: 'Given'},
        {definition: 'b', kind: '*'},
        {definition: 'c', kind: 'toString'},
      ],
    })
      .split('\n')
      .filter((line) => line.includes('await ') || line.includes(" from 'e2ed'")),
    'generateTestStub uses only own properties of specified kindMap',
  ).eql([
    "import {*, toString, Дано} from 'e2ed';",
    "  await Дано('a', async () => {});",
    "  await *('b', async () => {});",
    "  await toString('c', async () => {});",
  ]);

  await expect(
    generateTestStub({
      name: 'Custom step body',
      options: {meta: {testId: '51'}},
      stepBody: '// TODO\n\nawait pause();',
      steps: [{definition: 'a', kind: 'When'}],
    })
      .split('\n')
      .slice(4, -2),
    'generateTestStub inserts multiline custom step body into each step with indentation',
  ).eql(["  await When('a', async () => {", '    // TODO', '', '    await pause();', '  });']);

  const literals = trickyStrings.map((definition) =>
    getStepDefinitionLiteral(
      generateTestStub({
        name: 'q',
        options: {meta: {testId: '50'}},
        stepBody: '',
        steps: [{definition, kind: 'Given'}],
      }),
    ),
  );

  await expect(
    literals.every((literal) => literal.startsWith("'") && literal.endsWith("'")),
    'generateTestStub uses single quotes for step definitions',
  ).ok();

  await expect(
    literals.map(evaluateLiteral),
    'generateTestStub escapes step definitions correctly',
  ).eql(trickyStrings);
});
