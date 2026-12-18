import { Component, inject, REQUEST } from '@angular/core';
import { serverValue } from '../server-value';

interface DynamicData {
  renderedAt: string;
  requestId: string;
  requestUrl: string;
}

@Component({
  selector: 'app-dynamic',
  template: `
    <h1>Dynamic server-rendered page</h1>
    <dl>
      <dt>Rendered at</dt>
      <dd id="rendered-at">{{ data.renderedAt }}</dd>
      <dt>Render id</dt>
      <dd id="render-id">{{ data.requestId }}</dd>
      <dt>Request URL seen by Angular</dt>
      <dd id="request-url">{{ data.requestUrl }}</dd>
    </dl>
    <p>Each request renders new values on the server. The browser reuses them through hydration.</p>
  `,
})
export class Dynamic {
  private readonly request = inject(REQUEST, { optional: true });

  protected readonly data = serverValue<DynamicData>('dynamic-data', () => ({
    renderedAt: new Date().toISOString(),
    requestId: crypto.randomUUID(),
    requestUrl: this.request?.url ?? 'browser',
  }));
}
