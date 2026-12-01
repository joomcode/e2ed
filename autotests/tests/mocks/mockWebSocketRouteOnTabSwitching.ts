import {test} from 'autotests';
import {sendScore} from 'autotests/entities';
import {E2edReportExample} from 'autotests/pageObjects/pages';
import {Score as ScoreRoute} from 'autotests/routes/webSocketRoutes';
import {expect} from 'e2ed';
import {
  mockWebSocketRoute,
  navigateToPage,
  switchToMainTab,
  switchToTab,
  unmockWebSocketRoute,
  waitForNewTab,
} from 'e2ed/actions';
import {assertFunctionThrows} from 'e2ed/utils';

import type {Url} from 'e2ed/types';

const pageState = '5';
const size = 3;
const webSocketUrl = `wss://localhost/score?size=${size}` as Url;

test(
  'mockWebSocketRoute works on all tabs after switching between them, and unmockWebSocketRoute cancels it',
  {meta: {testId: '42'}},
  async () => {
    await mockWebSocketRoute(ScoreRoute, (routeParams, {pageState: statePageState}) => {
      const stateScore = Number(statePageState);

      return {score: routeParams.size * stateScore};
    });

    const reportPage = await navigateToPage(E2edReportExample);

    const resultOnMainTab = await sendScore(pageState, webSocketUrl);

    const newTab = await waitForNewTab(
      async () => {
        await reportPage.clickLogo();
      },
      {timeout: 10_000},
    );

    await switchToTab(newTab);

    const resultOnNewTab = await sendScore(pageState, webSocketUrl);

    await switchToMainTab();

    const resultOnMainTabAfterSwitchingBack = await sendScore(pageState, webSocketUrl);

    const expectedResult = {score: size * Number(pageState)};

    await expect(
      [resultOnMainTab, resultOnNewTab, resultOnMainTabAfterSwitchingBack].map(
        (result) => JSON.parse(result) as unknown,
      ),
      'mocked WebSocket works on the main tab, on the new tab and on the main tab after switching back',
    ).eql([expectedResult, expectedResult, expectedResult]);

    await unmockWebSocketRoute(ScoreRoute);

    await assertFunctionThrows(async () => {
      await sendScore(pageState, webSocketUrl);
    }, 'throws an error after unmocking WebSocket route');
  },
);
