import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-hydrated-counter',
  template: `
    <p>Server-rendered deferred block. Click to hydrate it and count.</p>
    <button type="button" (click)="count.set(count() + 1)">Clicked {{ count() }} times</button>
  `,
})
export class HydratedCounter {
  protected readonly count = signal(0);
}
