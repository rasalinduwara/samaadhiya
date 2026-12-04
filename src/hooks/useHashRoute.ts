import { useEffect, useState } from 'react';

export type Route = { name: 'gallery' } | { name: 'color'; id: string } | { name: 'draw' };

function parse(hash: string): Route {
  const h = hash.replace(/^#\/?/, '');
  const [seg, id] = h.split('/');
  if (seg === 'color' && id) return { name: 'color', id: decodeURIComponent(id) };
  if (seg === 'draw') return { name: 'draw' };
  return { name: 'gallery' };
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parse(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navigate(path: '/' | '/draw' | `/color/${string}`): void {
  window.location.hash = path === '/' ? '/' : path;
}
