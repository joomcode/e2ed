import {connect} from 'node:net';

const connectTimeoutInMs = 2_000;

/**
 * Returns `true` if something listens on the local port.
 * @internal
 */
export const isPortBusy = (port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = connect({host: 'localhost', port, timeout: connectTimeoutInMs});

    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => resolve(false));
  });
