import { useEffect, useState } from 'react';

// Minimal hash router — no dependency. Routes: '/', '/analyze', '/admin'.
export type Route = '/' | '/analyze' | '/admin';

function parse(): Route {
  const h = window.location.hash.replace(/^#/, '') || '/';
  if (h.startsWith('/analyze')) return '/analyze';
  if (h.startsWith('/admin')) return '/admin';
  return '/';
}

export function navigate(route: Route): void {
  if (window.location.hash.replace(/^#/, '') !== route) {
    window.location.hash = route;
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(parse());
  useEffect(() => {
    const onChange = () => setRoute(parse());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
