import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-form',
  template: `
    <h1>Form mutation</h1>
    <p>Submit data to the server. The Express <code>POST /form</code> handler requires the browser
      <code>Origin</code> to match the public host before accepting the submission.</p>
    @if (submitted) {
      <p id="form-result" role="status">Form received: {{ submitted }}</p>
    }
    <form method="post" action="/form">
      <label for="name">Name (1–40 characters, not sensitive)</label>
      <input id="name" name="name" required maxlength="40" autocomplete="off" />
      <button type="submit">Submit</button>
    </form>
  `,
})
export class FormPage {
  protected readonly submitted = inject(ActivatedRoute).snapshot.queryParamMap.get('submitted');
}
