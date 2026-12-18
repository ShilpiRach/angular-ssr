import { Component } from '@angular/core';

@Component({
  selector: 'app-client-only',
  template: `
    <h1>Client-rendered page</h1>
    <p>This route uses <code>RenderMode.Client</code>. The server returns the application shell
      and this text is rendered in the browser.</p>
  `,
})
export class ClientOnly {}
