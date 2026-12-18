import { Component } from '@angular/core';
import { serverValue } from '../server-value';

@Component({
  selector: 'app-prerendered',
  template: `
    <h1>Prerendered page</h1>
    <p>This HTML was generated at build time by <code>RenderMode.Prerender</code>.</p>
    <p>Prerendered at <span id="prerendered-at">{{ prerenderedAt }}</span>.</p>
  `,
})
export class Prerendered {
  protected readonly prerenderedAt = serverValue('prerendered-at', () => new Date().toISOString());
}
