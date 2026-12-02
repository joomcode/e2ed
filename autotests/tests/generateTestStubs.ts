/* eslint-disable @typescript-eslint/no-magic-numbers */

import {test} from 'autotests';
import {expect} from 'e2ed';
import {getCamelCaseFileName} from 'e2ed/utils';

const longLatinText = 'x'.repeat(300);
const longCyrillicWord = 'Ж'.repeat(150);
const longCyrillicText = `тест ${'слово '.repeat(60)}`;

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
});
