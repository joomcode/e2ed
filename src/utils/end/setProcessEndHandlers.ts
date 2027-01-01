import {e2edEnvironment, EndE2edReason, IS_EXPLORE} from '../../constants/internal';

import {generalLog} from '../generalLog';

import {endE2ed} from './endE2ed';

/**
 * `nodejs` e2ed process end hanlder.
 * @internal
 */
const endHandler = (signal: NodeJS.Signals): void => {
  const message = `Receive nodejs e2ed process end signal ${signal}`;

  e2edEnvironment.E2ED_TERMINATION_SIGNAL = signal;

  // eslint-disable-next-line no-console
  console.log(message);
  generalLog(message);

  endE2ed(EndE2edReason.ProcessEndSignal);

  // eslint-disable-next-line global-require
  const {registerEndE2edRunEvent} = require<typeof import('../events')>('../events');

  void registerEndE2edRunEvent();
};

/**
 * Set `nodejs` e2ed process end hanlders (`SIGHUP`, `SIGINT`, `SIGTERM`, `SIGUSR1`).
 * In explore mode, the end of the parent process is the same as `SIGTERM`: tests wait for their bound browsers without
 * timeouts, and the parent process may not have time to forward the signal (on Windows, a signal kills it at once).
 * @internal
 */
export const setProcessEndHandlers = (): void => {
  process.on('SIGHUP', endHandler);
  process.on('SIGINT', endHandler);
  process.on('SIGTERM', endHandler);
  process.on('SIGUSR1', endHandler);

  if (IS_EXPLORE) {
    process.on('disconnect', () => endHandler('SIGTERM'));
    // the subscription should not keep the process alive
    process.channel?.unref();
  }
};
