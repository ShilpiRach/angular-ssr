import { Component } from '@angular/core';

@Component({
  selector: 'app-middleware-check',
  template: `
    <h1>Middleware check</h1>
    <p>Middleware check reached Angular SSR. The Express server adds the
      <code>x-builder-apps-proxy: active</code> response header.</p>
  `,
})
export class MiddlewareCheck {}
