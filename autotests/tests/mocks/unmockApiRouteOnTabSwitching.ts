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
  unmockApiRoute,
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
  'unmockApiRoute cancels the interception on all tabs after switching between them',
  {enableCsp: false, meta: {testId: '40'}},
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

    const newTab = await waitForNewTab(
      async () => {
        await reportPage.clickLogo();
      },
      {timeout: 10_000},
    );

    await switchToTab(newTab);

    const mockedProductOnNewTab = await addProduct(product);

    await expect(mockedProductOnNewTab.output, 'mock works on the new tab').eql(mockedOutput);

    await unmockApiRoute(CreateProductRoute);

    const productOnNewTab = await addProduct(product);

    await switchToMainTab();

    const productOnMainTab = await addProduct(product);

    await expect(
      [productOnNewTab, productOnMainTab].map(
        (apiProduct) => 'title' in apiProduct && apiProduct.title === product.model,
      ),
      'API mock on CreateProductRoute was unmocked on the new tab and on the main tab',
    ).eql([true, true]);
  },
);
