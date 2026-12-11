import {setIsPageNavigatingNow} from '../../context/isPageNavigatingNow';

import type {Request as PlaywrightRequest} from '@playwright/test';

type NavigationRequestsCounter = Readonly<{
  onRequest: (request: PlaywrightRequest) => void;
  onRequestFailed: (request: PlaywrightRequest) => void;
  onResponse: (request: PlaywrightRequest) => void;
}>;

const afterNavigationRequestsDelayInMs = 300;

/**
 * Creates counter of navigation requests of the page, that sets whether the page is navigating now:
 * a navigation request is complete when it gets a response or fails without a response.
 * @internal
 */
export const createNavigationRequestsCounter = (): NavigationRequestsCounter => {
  const requestsWithResponse = new WeakSet<PlaywrightRequest>();
  let navigationRequestsCount = 0;

  const completeNavigationRequest = (): void => {
    setTimeout(() => {
      navigationRequestsCount -= 1;

      setIsPageNavigatingNow(navigationRequestsCount > 0);
    }, afterNavigationRequestsDelayInMs);
  };

  return {
    onRequest: (request) => {
      if (request.isNavigationRequest()) {
        navigationRequestsCount += 1;

        setIsPageNavigatingNow(navigationRequestsCount > 0);
      }
    },
    onRequestFailed: (request) => {
      if (request.isNavigationRequest() && !requestsWithResponse.has(request)) {
        completeNavigationRequest();
      }
    },
    onResponse: (request) => {
      if (request.isNavigationRequest()) {
        requestsWithResponse.add(request);

        completeNavigationRequest();
      }
    },
  };
};
