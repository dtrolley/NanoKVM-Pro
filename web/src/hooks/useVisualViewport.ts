import { useEffect } from 'react';
import debounce from 'lodash.debounce';

/**
 * Keeps a set of CSS custom properties in sync with the visual viewport so the
 * layout follows iOS Safari correctly when the browser chrome or the on-screen
 * keyboard shows/hides.
 *
 * iOS Safari does not resize the layout viewport (and `100vh` stays constant)
 * when the software keyboard appears, which makes height calculations based on
 * `vh`/`window.innerHeight` jump around. The `visualViewport` API reports the
 * actually-visible region, so we mirror it onto:
 *
 *   --app-height          height of the visible viewport (px)
 *   --app-keyboard-inset  area obscured at the bottom, e.g. by the keyboard (px)
 *
 * Consumers should fall back to `100dvh` / `0px` for environments without the
 * `visualViewport` API.
 */
export function useVisualViewport(): void {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;

    const apply = () => {
      const height = vv ? vv.height : window.innerHeight;
      const layoutHeight = window.innerHeight;

      // Amount of the layout viewport hidden at the bottom (keyboard, toolbar).
      const inset = vv ? Math.max(0, layoutHeight - vv.height - vv.offsetTop) : 0;

      root.style.setProperty('--app-height', `${Math.round(height)}px`);
      root.style.setProperty('--app-keyboard-inset', `${Math.round(inset)}px`);
    };

    // Debounce to avoid layout thrash while the keyboard/toolbar animates.
    const handleResize = debounce(apply, 100, { leading: true, trailing: true });

    apply();

    if (vv) {
      vv.addEventListener('resize', handleResize);
      vv.addEventListener('scroll', handleResize);
    }
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      handleResize.cancel();

      if (vv) {
        vv.removeEventListener('resize', handleResize);
        vv.removeEventListener('scroll', handleResize);
      }
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);

      // Reset so non-desktop routes fall back to the CSS default.
      root.style.removeProperty('--app-height');
      root.style.removeProperty('--app-keyboard-inset');
    };
  }, []);
}
