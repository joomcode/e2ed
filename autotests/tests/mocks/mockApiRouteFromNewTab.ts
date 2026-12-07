import {test} from 'autotests';
import {addProduct} from 'autotests/entities';
import {E2edReportExample} from 'autotests/pageObjects/pages';
import {CreateProduct as CreateProductRoute} from 'autotests/routes/apiRoutes';
import {expect} from 'e2ed';
import {
  mockApiRoute,
  navigateToPage,
  switchToMainTab,
  switchToTab,
  waitForNewTab,
} from 'e2ed/actions';

import type {DeviceId, Product, ProductId} from 'autotests/types';

const mockedOutput = 'mocked output';
const productId = 17;
const product: Product = {
  id: productId as ProductId,
  input: 1,
  model: 'samsung',
  size: '3',
  version: '12',
};

test(
  'mockApiRoute called on the new tab works on the main tab after switching back',
  {enableCsp: false, meta: {testId: '41'}},
  async () => {
    const reportPage = await navigateToPage(E2edReportExample);

    const newTab = await waitForNewTab(
      async () => {
        await reportPage.clickLogo();
      },
      {timeout: 10_000},
    );

    await switchToTab(newTab);

    await navigateToPage(E2edReportExample);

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

    const productOnNewTab = await addProduct(product);

    await switchToMainTab();

    const productOnMainTab = await addProduct(product);

    await expect(
      [productOnNewTab.output, productOnMainTab.output],
      'mock called on the new tab works on the new tab and on the main tab',
    ).eql([mockedOutput, mockedOutput]);
  },
);
