import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

const PAGE_SCROLL_SELECTOR = '[data-atlas-page-scroll]';

function scrollPageToTop() {
  const position: ScrollToOptions = {
    top: 0,
    left: 0,
    behavior: 'auto',
  };

  window.scrollTo(position);
  document.scrollingElement?.scrollTo(position);
  document.querySelector<HTMLElement>(PAGE_SCROLL_SELECTOR)?.scrollTo(position);
}

function scrollToHash(hash: string) {
  if (!hash) return;

  try {
    const targetId = decodeURIComponent(hash.slice(1));
    document.getElementById(targetId)?.scrollIntoView({
      behavior: 'auto',
      block: 'start',
    });
  } catch {
    // Invalid percent-encoding should not prevent route navigation.
  }
}

/**
 * Keeps route navigation deterministic: every pathname starts at the top,
 * including browser history navigation, while deliberate hash links keep
 * their native target behavior.
 */
export function RouteScrollManager() {
  const { pathname, hash } = useLocation();
  const previousPathname = useRef<string | null>(null);

  useLayoutEffect(() => {
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';

    return () => {
      window.history.scrollRestoration = previousRestoration;
    };
  }, []);

  useLayoutEffect(() => {
    if (previousPathname.current === pathname) return;

    previousPathname.current = pathname;

    if (hash) {
      scrollToHash(hash);
      return;
    }

    scrollPageToTop();
  }, [hash, pathname]);

  return null;
}

