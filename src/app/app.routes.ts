import { Routes } from '@angular/router';
import { Home } from './pages/home';
import { Dynamic } from './pages/dynamic';
import { ProductPage } from './pages/product';
import { Prerendered } from './pages/prerendered';
import { ClientOnly } from './pages/client-only';
import { Streaming } from './pages/streaming';
import { MiddlewareCheck } from './pages/middleware-check';
import { FormPage } from './pages/form';
import { NotFound } from './pages/not-found';

export const routes: Routes = [
  { path: '', component: Home, title: 'Angular SSR on App Service Builder' },
  { path: 'dynamic', component: Dynamic, title: 'Dynamic SSR' },
  { path: 'products/:slug', component: ProductPage, title: 'Product' },
  { path: 'prerendered', component: Prerendered, title: 'Prerendered' },
  { path: 'client-only', component: ClientOnly, title: 'Client-rendered' },
  { path: 'streaming', component: Streaming, title: 'Hydration and incremental hydration' },
  { path: 'middleware-check', component: MiddlewareCheck, title: 'Middleware check' },
  { path: 'form', component: FormPage, title: 'Form mutation' },
  { path: '**', component: NotFound, title: 'Page not found' },
];
