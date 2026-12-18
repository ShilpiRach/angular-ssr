import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: `
    <header class="site-header">
      <a routerLink="/" class="brand">
        <img src="/brand/builder.svg" alt="" width="28" height="28" />
        <span>App Service Builder · Angular SSR sample</span>
      </a>
    </header>
    <main>
      <router-outlet />
    </main>
  `,
})
export class App {}
