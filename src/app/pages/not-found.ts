import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <h1>Angular page not found</h1>
    <p>The wildcard route rendered this page with HTTP 404.</p>
    <p><a routerLink="/">Back to home</a></p>
  `,
})
export class NotFound {}
