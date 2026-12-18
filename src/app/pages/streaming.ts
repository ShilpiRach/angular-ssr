import { Component } from '@angular/core';
import { HydratedCounter } from './hydrated-counter';
import { TimedSection } from './timed-section';

@Component({
  selector: 'app-streaming',
  imports: [HydratedCounter, TimedSection],
  template: `
    <h1>Hydration and incremental hydration</h1>
    <p>
      Angular SSR renders the complete document before sending it. It does not stream HTML,
      so this page demonstrates full hydration and incremental hydration instead of streaming SSR.
    </p>
    <section>
      <h2>Incremental hydration (hydrate on interaction)</h2>
      @defer (hydrate on interaction) {
        <app-hydrated-counter />
      } @placeholder {
        <p>Counter placeholder</p>
      }
    </section>
    <section>
      <h2>Client-side deferred section (on timer 2s)</h2>
      @defer (on timer(2s)) {
        <app-timed-section />
      } @placeholder {
        <p id="timed-placeholder">Deferred section placeholder (loads in the browser after 2 seconds)</p>
      }
    </section>
  `,
})
export class Streaming {}
