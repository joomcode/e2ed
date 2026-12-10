import {ADDITIONAL_STEP_TIMEOUT, LogEventType} from '../../constants/internal';
import {step} from '../../step';
import {assertValueIsDefined, assertValueIsTrue} from '../../utils/asserts';
import {getFullPackConfig} from '../../utils/config';
import {E2edError} from '../../utils/error';
import {setCustomInspectOnFunction} from '../../utils/fn';
import {getDurationWithUnits} from '../../utils/getDurationWithUnits';
import {getRouteInstanceFromUrl} from '../../utils/getRouteInstanceFromUrl';

import {waitForResponse} from './waitForResponse';

import type {
  ApiRouteClassTypeWithGetParamsFromUrl,
  MaybePromise,
  Request,
  Response,
  ResponsePredicate,
  ResponseWithRequest,
  Trigger,
} from '../../types/internal';

type Action = (<RouteParams, SomeRequest extends Request, SomeResponse extends Response>(
  Route: ApiRouteClassTypeWithGetParamsFromUrl<RouteParams, SomeRequest, SomeResponse>,
  trigger: Trigger | undefined,
  options?: Options<RouteParams, SomeRequest, SomeResponse>,
) => Return<RouteParams, SomeRequest, SomeResponse>) &
  (<RouteParams, SomeRequest extends Request, SomeResponse extends Response>(
    Route: ApiRouteClassTypeWithGetParamsFromUrl<RouteParams, SomeRequest, SomeResponse>,
    options?: Options<RouteParams, SomeRequest, SomeResponse>,
  ) => Return<RouteParams, SomeRequest, SomeResponse>);

type Options<RouteParams, SomeRequest extends Request, SomeResponse extends Response> = Readonly<{
  predicate?: (
    routeParams: RouteParams,
    response: ResponseWithRequest<SomeRequest, SomeResponse>,
  ) => MaybePromise<boolean>;
  skipLogs?: boolean;
  timeout?: number;
}>;

type Return<RouteParams, SomeRequest extends Request, SomeResponse extends Response> = Promise<
  Readonly<{response: ResponseWithRequest<SomeRequest, SomeResponse>; routeParams: RouteParams}>
>;

/**
 * Waits for some response (from browser) to the route filtered by route parameters predicate.
 * If the function runs longer than the specified timeout, it is rejected.
 * @example
 * const {response, routeParams} = await waitForResponseToRoute(AddUserRoute, async () => {
 *   await click(page.submitButton);
 * });
 */
export const waitForResponseToRoute = (async <
  RouteParams,
  SomeRequest extends Request,
  SomeResponse extends Response,
>(
  Route: ApiRouteClassTypeWithGetParamsFromUrl<RouteParams, SomeRequest, SomeResponse>,
  triggerOrOptions?: Options<RouteParams, SomeRequest, SomeResponse> | Trigger,
  options?: Options<RouteParams, SomeRequest, SomeResponse>,
): Return<RouteParams, SomeRequest, SomeResponse> => {
  const trigger = typeof triggerOrOptions === 'function' ? triggerOrOptions : undefined;
  const finalOptions =
    typeof triggerOrOptions === 'function' ? options : (triggerOrOptions ?? options);

  const {predicate = () => true} = finalOptions ?? {};
  const timeout = finalOptions?.timeout ?? getFullPackConfig().waitForResponseTimeout;

  const timeoutWithUnits = getDurationWithUnits(timeout);

  setCustomInspectOnFunction(predicate);

  if (trigger !== undefined) {
    setCustomInspectOnFunction(trigger);
  }

  const sentinelValue: unique symbol = Symbol('sentinel value');

  let response: ResponseWithRequest<SomeRequest, SomeResponse> | undefined;
  let routeParams: RouteParams | typeof sentinelValue = sentinelValue;

  await step(
    `Wait for response to route "${Route.name}" with timeout ${timeoutWithUnits}`,
    async () => {
      const predicateForResponse: ResponsePredicate<SomeRequest, SomeResponse> = async (
        responseObject,
      ) => {
        const {request} = responseObject;
        const maypeRouteWithRouteParams = getRouteInstanceFromUrl(request.url, Route);

        if (maypeRouteWithRouteParams === undefined) {
          return false;
        }

        const {routeParams: currentRouteParams} = maypeRouteWithRouteParams;

        const isRequestMatched = await predicate(currentRouteParams, responseObject);

        if (isRequestMatched !== true) {
          return false;
        }

        assertValueIsTrue(routeParams === sentinelValue, 'routeParams was not setted');

        routeParams = currentRouteParams;

        return true;
      };

      response = await waitForResponse(predicateForResponse, trigger, {
        skipLogs: true,
        timeout,
      });

      if (routeParams === sentinelValue) {
        throw new E2edError('routeParams is not setted', {predicate, response});
      }

      return {response, routeParams: routeParams satisfies RouteParams};
    },
    {
      payload: {predicate, timeoutWithUnits, trigger},
      skipLogs: finalOptions?.skipLogs ?? false,
      timeout: timeout + ADDITIONAL_STEP_TIMEOUT,
      type: LogEventType.InternalAction,
    },
  );

  assertValueIsDefined(response, 'response is defined', {predicate, trigger});

  return {response, routeParams: routeParams as RouteParams};
}) as Action;
