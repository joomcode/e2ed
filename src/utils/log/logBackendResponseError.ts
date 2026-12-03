import {
  BACKEND_RESPONSE_ERROR_LOG_MESSAGE,
  LogEventStatus,
  LogEventType,
} from '../../constants/internal';

import {log} from './log';

import type {Payload, ResponseWithRequest} from '../../types/internal';

/**
 * Logs backend response as error by log payload.
 * @internal
 */
export const logBackendResponseError = (
  {request: {url}, statusCode}: ResponseWithRequest,
  payload: Payload,
): void => {
  log(
    `${BACKEND_RESPONSE_ERROR_LOG_MESSAGE}${statusCode}) with error on ${url}`,
    {...payload, logEventStatus: LogEventStatus.Failed},
    LogEventType.InternalUtil,
  );
};
