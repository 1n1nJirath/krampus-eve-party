let read: () => number = Date.now;

/** The game's context gives its clock here, which is corrected for the difference with the server. */
export const setServerClock = (clock: () => number) => {
  read = clock;
};

/** The same moment on every device, also for hooks that run without the game's context. */
export const getServerNow = () => read();
