import {test} from 'autotests';
import {E2edReportExample} from 'autotests/pageObjects/pages';
import {CreateProduct as CreateProductRoute} from 'autotests/routes/apiRoutes';
import {createClientFunction, expect} from 'e2ed';
import {
  mockApiRoute,
  navigateToPage,
  switchToMainTab,
  switchToTab,
  waitForNewTab,
} from 'e2ed/actions';

import type {DeviceId} from 'autotests/types';
import type {Url} from 'e2ed/types';

const mockedOutput = 'mocked output';
const productUrl = 'https://dummyjson.com/products/add?id=17&size=3' as Url;

const fetchProductOutput = createClientFunction(
  async (url: Url) => {
    const response = await fetch(url, {
      body: JSON.stringify({input: 1, model: 'samsung', version: '12'}),
      headers: {'content-type': 'application/json'},
      method: 'POST',
    });
    const body = (await response.json()) as {output?: unknown};

    return String(body.output);
  },
  {name: 'fetchProductOutput', timeout: 5_000},
);

test(
  'mockApiRoute works on all tabs after switching between them',
  {enableCsp: false, meta: {testId: '39'}},
  async () => {
    await mockApiRoute(CreateProductRoute, (routeParams, {method, query, requestBody, url}) => {
      const responseBody = {
        id: routeParams.id,
        method,
        output: mockedOutput,
        payload: {id: String(routeParams.id) as DeviceId, ...requestBody},
        query,
        url,
      };

      return {responseBody};
    });

    const reportPage = await navigateToPage(E2edReportExample);

    const outputOnMainTab = await fetchProductOutput(productUrl);

    const newTab = await waitForNewTab(
      async () => {
        await reportPage.clickLogo();
      },
      {timeout: 10_000},
    );

    await switchToTab(newTab);

    const outputOnNewTab = await fetchProductOutput(productUrl);

    await switchToMainTab();

    const outputOnMainTabAfterSwitchingBack = await fetchProductOutput(productUrl);

    await expect(
      [outputOnMainTab, outputOnNewTab, outputOnMainTabAfterSwitchingBack],
      'mock works on the main tab, on the new tab and on the main tab after switching back',
    ).eql([mockedOutput, mockedOutput, mockedOutput]);
  },
);
