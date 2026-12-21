import { type TouchEvent as ReactTouchEvent, useEffect, useRef } from "react";

// Safari on iPhone sends no contextmenu event for a touch and hold, so a row whose menu opens on
// contextmenu needs its own timer on a touch screen. 500 ms is the iOS long-press default.
export const TOUCH_LONG_PRESS_MS = 500;
// A finger that moves farther scrolls the list or drags the row; it does not open the menu.
const TOUCH_LONG_PRESS_SLOP_PX = 10;

interface TouchLongPressState {
  timer: ReturnType<typeof setTimeout> | null;
  startX: number;
  startY: number;
  element: HTMLElement | null;
  touching: boolean;
  fired: boolean;
}

export function useTouchLongPress(
  onLongPress: (point: { x: number; y: number }, element: HTMLElement) => void,
) {
  const state = useRef<TouchLongPressState>({
    timer: null,
    startX: 0,
    startY: 0,
    element: null,
    touching: false,
    fired: false,
  });

  const cancelTimer = () => {
    if (state.current.timer !== null) clearTimeout(state.current.timer);
    state.current.timer = null;
  };
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- clears the hold timer when the row unmounts during a hold
  useEffect(
    () => () => {
      if (state.current.timer !== null) clearTimeout(state.current.timer);
    },
    [],
  );
  const fire = () => {
    cancelTimer();
    const { element, startX: x, startY: y } = state.current;
    if (element === null) return;
    state.current.fired = true;
    onLongPress({ x, y }, element);
  };

  return {
    handlers: {
      onTouchStart: (event: ReactTouchEvent<HTMLElement>) => {
        cancelTimer();
        state.current.fired = false;
        const touch = event.touches.length === 1 ? event.touches[0] : undefined;
        state.current.touching = touch !== undefined;
        if (touch === undefined) return;
        const { clientX: x, clientY: y } = touch;
        state.current.startX = x;
        state.current.startY = y;
        state.current.element = event.currentTarget;
        state.current.timer = setTimeout(fire, TOUCH_LONG_PRESS_MS);
      },
      onTouchMove: (event: ReactTouchEvent) => {
        const touch = event.touches[0];
        if (state.current.timer === null || touch === undefined) return;
        const moved = Math.hypot(
          touch.clientX - state.current.startX,
          touch.clientY - state.current.startY,
        );
        if (moved > TOUCH_LONG_PRESS_SLOP_PX) cancelTimer();
      },
      onTouchEnd: (event: ReactTouchEvent) => {
        cancelTimer();
        state.current.touching = false;
        // The lift after a hold must not also click the row, or a menu item under the finger.
        if (state.current.fired) event.preventDefault();
      },
      onTouchCancel: () => {
        cancelTimer();
        state.current.touching = false;
      },
    },
    // Android Chrome also sends contextmenu during a hold. Returns true when the event belongs to
    // the hold: the menu opens once, from whichever of the two comes first.
    claimContextMenu: () => {
      if (!state.current.touching) return false;
      if (!state.current.fired) fire();
      return true;
    },
  };
}
