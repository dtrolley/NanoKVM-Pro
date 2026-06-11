import { useEffect, useRef } from 'react';
import { message } from 'antd';
import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import { MouseReportRelative } from '@/lib/mouse.ts';
import { client, MessageEvent } from '@/lib/websocket.ts';
import { scrollDirectionAtom, scrollIntervalAtom } from '@/jotai/mouse.ts';

import { MouseRelativeEvent } from './types.ts';

enum MouseButton {
  Left = 0,
  Right = 2
}

// Trackpad gesture tuning
const MOVE_SENSITIVITY = 1.6; // relative-cursor speed multiplier for drags
const TAP_MAX_DURATION = 250; // ms — longer presses are not taps
const TAP_MOVE_THRESHOLD = 10; // px — more movement than this is a drag, not a tap

export const Relative = () => {
  const { t } = useTranslation();
  const [messageApi, contextHolder] = message.useMessage();

  const scrollDirection = useAtomValue(scrollDirectionAtom);
  const scrollInterval = useAtomValue(scrollIntervalAtom);

  const mouseRef = useRef(new MouseReportRelative());
  const isLockedRef = useRef(false);
  const lastScrollTimeRef = useRef(0);

  // Trackpad (touch) gesture state
  const touchStartTimeRef = useRef(0);
  const touchStartPosRef = useRef({ x: 0, y: 0 });
  const lastTouchRef = useRef({ x: 0, y: 0 });
  const lastTouchYRef = useRef(0);
  const maxTouchesRef = useRef(0);
  const hasMovedRef = useRef(false);

  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  // Mouse handler
  function handleMouseEvent(event: MouseRelativeEvent) {
    let report: Uint8Array;
    const mouse = mouseRef.current;

    switch (event.type) {
      case 'mousedown':
        mouse.buttonDown(event.button);
        report = mouse.buildButtonReport();
        break;
      case 'mouseup':
        mouse.buttonUp(event.button);
        report = mouse.buildButtonReport();
        break;
      case 'wheel':
        report = mouse.buildReport(0, 0, event.deltaY);
        break;
      case 'move':
        report = mouse.buildReport(event.deltaX, event.deltaY);
        break;
      default:
        report = mouse.buildReport(0, 0);
        break;
    }

    const data = new Uint8Array([MessageEvent.Mouse, ...report]);
    client.send(data);
  }

  useEffect(() => {
    const screen = document.getElementById('screen');
    if (!screen) return;

    // Pointer lock is mouse-only; touch devices use the trackpad gestures below.
    if (!isTouchDevice) {
      showMessage();
    }

    screen.addEventListener('click', handleMouseClick);
    screen.addEventListener('mousedown', handleMouseDown);
    screen.addEventListener('mouseup', handleMouseUp);
    screen.addEventListener('mousemove', handleMouseMove);
    screen.addEventListener('wheel', handleMouseWheel, { passive: false });
    screen.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', handlePointerLockChange);

    // Trackpad-style touch gestures (relative mode):
    //   1-finger drag      -> move cursor
    //   1-finger tap       -> left click
    //   2-finger tap       -> right click
    //   2-finger drag      -> scroll
    screen.addEventListener('touchstart', handleTouchStart, { passive: false });
    screen.addEventListener('touchmove', handleTouchMove, { passive: false });
    screen.addEventListener('touchend', handleTouchEnd, { passive: false });
    screen.addEventListener('touchcancel', handleTouchCancel, { passive: false });

    // Trackpad touch start
    function handleTouchStart(e: TouchEvent) {
      disableEvent(e);

      const touch = e.touches[0];
      if (!touch) return;

      touchStartTimeRef.current = Date.now();
      touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };
      lastTouchRef.current = { x: touch.clientX, y: touch.clientY };
      lastTouchYRef.current = touch.clientY;
      maxTouchesRef.current = e.touches.length;
      hasMovedRef.current = false;
    }

    // Trackpad touch move
    function handleTouchMove(e: TouchEvent) {
      disableEvent(e);

      const touch = e.touches[0];
      if (!touch) return;

      maxTouchesRef.current = Math.max(maxTouchesRef.current, e.touches.length);

      // Two-finger drag -> scroll (throttled, mirrors absolute-mode behaviour)
      if (e.touches.length > 1) {
        const currentTime = Date.now();
        if (currentTime - lastScrollTimeRef.current < scrollInterval) {
          return;
        }

        const delta = touch.clientY - lastTouchYRef.current;
        if (Math.abs(delta) > 2) {
          const deltaY = (delta > 0 ? 1 : -1) * scrollDirection;
          handleMouseEvent({ type: 'wheel', deltaY });
          lastTouchYRef.current = touch.clientY;
          lastScrollTimeRef.current = currentTime;
        }
        hasMovedRef.current = true;
        return;
      }

      // One-finger drag -> relative cursor move
      const deltaX = (touch.clientX - lastTouchRef.current.x) * MOVE_SENSITIVITY;
      const deltaY = (touch.clientY - lastTouchRef.current.y) * MOVE_SENSITIVITY;
      lastTouchRef.current = { x: touch.clientX, y: touch.clientY };

      const dist = Math.hypot(
        touch.clientX - touchStartPosRef.current.x,
        touch.clientY - touchStartPosRef.current.y
      );
      if (dist > TAP_MOVE_THRESHOLD) {
        hasMovedRef.current = true;
      }

      if (deltaX !== 0 || deltaY !== 0) {
        handleMouseEvent({ type: 'move', deltaX, deltaY });
      }
    }

    // Trackpad touch end -> taps become clicks
    function handleTouchEnd(e: TouchEvent) {
      disableEvent(e);

      // Wait until all fingers are lifted before classifying the gesture.
      if (e.touches.length > 0) {
        return;
      }

      const duration = Date.now() - touchStartTimeRef.current;
      const wasTap = !hasMovedRef.current && duration < TAP_MAX_DURATION;

      if (wasTap) {
        const button = maxTouchesRef.current >= 2 ? MouseButton.Right : MouseButton.Left;
        handleMouseEvent({ type: 'mousedown', button });
        setTimeout(() => {
          handleMouseEvent({ type: 'mouseup', button });
        }, 50);
      }

      maxTouchesRef.current = 0;
      hasMovedRef.current = false;
    }

    function handleTouchCancel(e: TouchEvent) {
      disableEvent(e);
      maxTouchesRef.current = 0;
      hasMovedRef.current = false;
    }

    // Mouse click event
    function handleMouseClick(event: MouseEvent) {
      disableEvent(event);

      if (!isLockedRef.current) {
        screen?.requestPointerLock();
      }
    }

    // Mouse down event
    function handleMouseDown(e: MouseEvent) {
      disableEvent(e);
      handleMouseEvent({ type: 'mousedown', button: e.button });
    }

    // Mouse up event
    function handleMouseUp(e: MouseEvent) {
      disableEvent(e);
      handleMouseEvent({ type: 'mouseup', button: e.button });
    }

    // Mouse move event
    function handleMouseMove(e: any) {
      disableEvent(e);

      const x = e.movementX || e.mozMovementX || e.webkitMovementX || 0;
      const y = e.movementY || e.mozMovementY || e.webkitMovementY || 0;
      if (x === 0 && y === 0) return;

      const deltaX = Math.abs(x * window.devicePixelRatio) < 10 ? x * 2 : x;
      const deltaY = Math.abs(y * window.devicePixelRatio) < 10 ? y * 2 : y;

      handleMouseEvent({ type: 'move', deltaX, deltaY });
    }

    // Mouse wheel event
    function handleMouseWheel(e: WheelEvent) {
      disableEvent(e);

      if (Math.floor(e.deltaY) === 0) {
        return;
      }

      const currentTime = Date.now();
      if (currentTime - lastScrollTimeRef.current < scrollInterval) {
        return;
      }

      const deltaY = (e.deltaY > 0 ? 1 : -1) * scrollDirection;
      handleMouseEvent({ type: 'wheel', deltaY });
      lastScrollTimeRef.current = currentTime;
    }

    function handlePointerLockChange() {
      isLockedRef.current = document.pointerLockElement === screen;
    }

    return () => {
      screen.removeEventListener('click', handleMouseClick);
      screen.removeEventListener('mousemove', handleMouseMove);
      screen.removeEventListener('mousedown', handleMouseDown);
      screen.removeEventListener('mouseup', handleMouseUp);
      screen.removeEventListener('wheel', handleMouseWheel);
      screen.removeEventListener('contextmenu', disableEvent);
      document.removeEventListener('pointerlockchange', handlePointerLockChange);

      screen.removeEventListener('touchstart', handleTouchStart);
      screen.removeEventListener('touchmove', handleTouchMove);
      screen.removeEventListener('touchend', handleTouchEnd);
      screen.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, [scrollDirection, scrollInterval]);

  // show message
  function showMessage() {
    messageApi.open({
      key: 'requestPointer',
      type: 'info',
      content: t('mouse.requestPointer'),
      duration: 3,
      style: {
        marginTop: '40vh'
      }
    });
  }

  // disable default events
  function disableEvent(event: any) {
    event.preventDefault();
    event.stopPropagation();
  }

  return <>{contextHolder}</>;
};
