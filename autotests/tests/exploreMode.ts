import {test} from 'autotests';
import {Search} from 'autotests/pageObjects/pages';
import {CreateProduct as CreateProductRoute} from 'autotests/routes/apiRoutes';
import {expect} from 'e2ed';
import {mockApiRoute, navigateToPage} from 'e2ed/actions';

import type {DeviceId} from 'autotests/types';

test(
  'Test with API mock and opened page (in explore mode its browser remains open)',
  {meta: {testId: '38'}},
  async () => {
    await mockApiRoute(CreateProductRoute, (routeParams, {method, query, requestBody, url}) => {
      const responseBody = {
        id: routeParams.id,
        method,
        output: 'mocked in explore mode',
        payload: {id: String(routeParams.id) as DeviceId, ...requestBody},
        query,
        url,
      };

      return {responseBody};
    });

    const searchPage = await navigateToPage(Search, {searchQuery: 'explore'});

    await expect(
      searchPage.searchInput.input,
      'search input is in viewport after page load',
    ).toBeInViewport();
  },
);
