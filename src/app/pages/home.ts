import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PRODUCTS } from '../products';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  template: `
    <h1>Angular is running</h1>
    <p>
      An Angular SSR application served by the <code>&#64;angular/ssr</code> Express server.
      Each link below is a feature exercised by <code>scripts/verify.ps1</code>.
    </p>
    <ul class="links">
      <li><a routerLink="/dynamic">/dynamic</a> — request-time SSR (RenderMode.Server)</li>
      @for (product of products; track product.slug) {
        <li><a [routerLink]="['/products', product.slug]">/products/{{ product.slug }}</a> — route parameter</li>
      }
      <li><a href="/products/unknown">/products/unknown</a> — HTTP 404 from RESPONSE_INIT</li>
      <li><a routerLink="/prerendered">/prerendered</a> — build-time prerender (RenderMode.Prerender)</li>
      <li><a routerLink="/client-only">/client-only</a> — browser-only rendering (RenderMode.Client)</li>
      <li><a routerLink="/streaming">/streaming</a> — hydration and incremental hydration (no HTML streaming)</li>
      <li><a routerLink="/middleware-check">/middleware-check</a> — Express response header</li>
      <li><a routerLink="/form">/form</a> — HTML form POST with an Origin check</li>
      <li><a href="/legacy">/legacy</a> — Express redirect to /</li>
      <li><a href="/missing-page">/missing-page</a> — wildcard 404 page</li>
      <li><a href="/brand/builder.svg">/brand/builder.svg</a> — static asset from public/</li>
      <li><a href="/api/health">/api/health</a>, <a href="/api/version">/api/version</a> — JSON endpoints</li>
      <li><a href="/api/stream">/api/stream</a> — streamed text/plain response</li>
    </ul>
  `,
})
export class Home {
  protected readonly products = PRODUCTS;
}
