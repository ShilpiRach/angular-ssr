import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'prerendered', renderMode: RenderMode.Prerender },
  { path: 'client-only', renderMode: RenderMode.Client },
  { path: 'dynamic', renderMode: RenderMode.Server },
  { path: 'products/:slug', renderMode: RenderMode.Server },
  { path: 'streaming', renderMode: RenderMode.Server },
  { path: 'middleware-check', renderMode: RenderMode.Server },
  { path: 'form', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Server, status: 404 },
];
