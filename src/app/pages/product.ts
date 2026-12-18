import { Component, inject, RESPONSE_INIT } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { findProduct } from '../products';

@Component({
  selector: 'app-product',
  imports: [RouterLink],
  template: `
    @if (product; as item) {
      <h1>{{ item.name }}</h1>
      <p>{{ item.description }}</p>
      <p>Slug: <code>{{ item.slug }}</code></p>
    } @else {
      <h1>Product not found</h1>
      <p>No product matches <code>{{ slug }}</code>. The server responded with HTTP 404.</p>
    }
    <p><a routerLink="/">Back to home</a></p>
  `,
})
export class ProductPage {
  protected readonly slug = inject(ActivatedRoute).snapshot.paramMap.get('slug') ?? '';
  protected readonly product = findProduct(this.slug);

  constructor() {
    const responseInit = inject(RESPONSE_INIT, { optional: true });
    if (!this.product && responseInit) {
      responseInit.status = 404;
    }
  }
}
