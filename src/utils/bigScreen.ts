/**
 * Lets the GM page put the big screen on full screen. A browser only allows that after a click in
 * the big screen's own window, unless the window that opened it hands its click over
 * (`delegate: 'fullscreen'`, Chrome and Edge). Where it can't, the big screen asks for one click.
 */
const CHANNEL = 'krampus_big_screen';
const ANSWER_MS = 700;

export type BigScreenOrder = 'FULL' | 'ASK_FOR_CLICK' | 'EXIT' | 'REPORT';
export type BigScreenAnswer = 'FULL' | 'WINDOW' | 'WAITS_FOR_CLICK';

type Message = { order: BigScreenOrder } | { answer: BigScreenAnswer };

let bigScreen: Window | null = null;

export function openBigScreen(): void {
  bigScreen = window.open('/display', '_blank');
}

/** GM page: `onAnswer` hears how every big screen in this browser is shown, now and later. */
export function connectBigScreens(onAnswer: (answer: BigScreenAnswer) => void) {
  const channel = new BroadcastChannel(CHANNEL);
  const send = (order: BigScreenOrder) => channel.postMessage({ order } satisfies Message);
  let hasAnswer = false;
  channel.onmessage = ({ data }: MessageEvent<Message>) => {
    if (!('answer' in data)) return;
    hasAnswer = true;
    onAnswer(data.answer);
  };
  // After a reload of this page, the big screen it opened still knows it, and says so
  const onHello = (e: MessageEvent) => {
    if (e.origin === window.location.origin && e.data === CHANNEL) bigScreen = e.source as Window;
  };
  window.addEventListener('message', onHello);
  send('REPORT');

  return {
    exit: () => send('EXIT'),
    /** False when no big screen is open in this browser. */
    goFull: async (): Promise<boolean> => {
      hasAnswer = false;
      if (bigScreen && !bigScreen.closed) {
        const order: Message = { order: 'FULL' };
        bigScreen.postMessage(order, {
          targetOrigin: window.location.origin,
          delegate: 'fullscreen',
        } as WindowPostMessageOptions);
      } else {
        send('ASK_FOR_CLICK');
      }
      await new Promise((resolve) => setTimeout(resolve, ANSWER_MS));
      return hasAnswer;
    },
    close: () => {
      window.removeEventListener('message', onHello);
      channel.close();
    },
  };
}

/** Big screen: follows the GM's orders. `setWaiting` shows or hides the request for a click. */
export function followBigScreenOrders(setWaiting: (isWaiting: boolean) => void): () => void {
  const channel = new BroadcastChannel(CHANNEL);
  const answer = (now: BigScreenAnswer) => channel.postMessage({ answer: now } satisfies Message);
  const report = () => answer(document.fullscreenElement ? 'FULL' : 'WINDOW');
  let isWaiting = false;
  const wait = (next: boolean) => {
    isWaiting = next;
    setWaiting(next);
  };
  const askForClick = () => {
    wait(true);
    answer('WAITS_FOR_CLICK');
  };
  const goFull = async () => {
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      askForClick();
    }
  };
  const obey = (order: BigScreenOrder) => {
    if (order === 'REPORT') {
      (window.opener as Window | null)?.postMessage(CHANNEL, window.location.origin);
      report();
    } else if (order === 'EXIT') {
      wait(false);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    } else if (document.fullscreenElement) report();
    else if (order === 'FULL') goFull();
    else askForClick();
  };
  const onMessage = (e: MessageEvent) => {
    if (e.origin === window.location.origin && e.data?.order === 'FULL') obey('FULL');
  };
  const onClick = () => {
    if (isWaiting) goFull();
  };
  const onChange = () => {
    if (document.fullscreenElement) wait(false);
    report();
  };
  channel.onmessage = ({ data }: MessageEvent<Message>) => {
    if ('order' in data) obey(data.order);
  };
  window.addEventListener('message', onMessage);
  window.addEventListener('click', onClick);
  document.addEventListener('fullscreenchange', onChange);
  obey('REPORT');
  return () => {
    channel.close();
    window.removeEventListener('message', onMessage);
    window.removeEventListener('click', onClick);
    document.removeEventListener('fullscreenchange', onChange);
  };
}
