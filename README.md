# App Service Builder: Angular SSR sample

An Angular 22 application with server-side rendering through `@angular/ssr` and
its generated Express server (`ng new --ssr`), used as a framework-compatibility
test fixture for [Azure App Service Builder](https://builder.appservice.azure.com/docs/).
It exercises render modes, hydration, route-level status codes, Express routes,
a streamed API response, and an Origin-checked HTML form behind a forwarding proxy.

**This is a test fixture, not a production template.** Every behavior listed below
is checked by `scripts/verify.ps1`. Results were obtained locally, directly and
behind a local approximation of the Builder request path; nothing here has been
qualified on a hosted App Service Builder deployment yet.

## Versions

| Component | Version |
|---|---|
| Angular (`@angular/core`, `@angular/ssr`, CLI) | 22.3.x (latest stable at creation; npm `latest` pointed to a 22.4 prerelease) |
| Express | 5.x (from the Angular SSR schematic) |
| Node.js | 24 (`platformVersion: "24"`) |

## Feature test matrix

| Feature | Route | How `verify.ps1` checks it | Builder expectation |
|---|---|---|---|
| Home (prerendered) | `/` | 200, contains `Angular is running` and route links | Expected to work |
| Request-time SSR (`RenderMode.Server`) | `/dynamic` | Two requests return different render ids; the request URL Angular saw uses the public host | Expected to work (requires host configuration below) |
| Route parameters | `/products/widget-1`, `/products/widget-2` | 200 with product name | Expected to work |
| Real 404 for unknown slug (`RESPONSE_INIT`) | `/products/unknown` | Status 404, `Product not found` | Expected to work |
| Wildcard 404 page (server route `status: 404`) | `/missing-page` | Status 404, `Angular page not found` | Expected to work |
| Build-time prerender (`RenderMode.Prerender`) | `/prerendered` | Timestamp identical across requests | Expected to work |
| Client-only rendering (`RenderMode.Client`) | `/client-only` | 200 app shell without the page text | Expected to work |
| Hydration + incremental hydration (`@defer (hydrate on interaction)`) | `/streaming` | Server-rendered defer content plus `ngb`/`ngh` hydration markers, `jsaction` replay attributes, transfer-state script; client-only `@defer (on timer(2s))` shows its placeholder | Expected to work; browser hydration is not executed by the script |
| Streaming SSR | — | **N/A.** Angular SSR renders the full document before responding; it does not stream HTML | N/A |
| Express response header | `/middleware-check` (all responses) | `x-builder-apps-proxy: active` | Expected to work |
| Static asset from `public/` | `/brand/builder.svg` | 200, `image/svg+xml` | Expected to work |
| Health | `/api/health` | 200, `{"status":"ok"}` | Expected to work (health check path) |
| Version | `/api/version` | `app: angular-ssr`, framework, Angular and Node.js versions | Expected to work |
| Redirect | `/legacy` | 301, `Location: /` | Expected to work |
| Form mutation with Origin check | `POST /form` | Same-origin POST → 303 → `Form received: …`; `Origin: https://evil.example` → 403 | Untested on Builder (depends on `X-Forwarded-Host` reaching the app) |
| Streaming API | `/api/stream` | `HttpClient` with `ResponseHeadersRead`: first bytes ≥ 1 s before completion, 5 chunks | Untested on Builder (expected: 2.5 s is far below the 100 s idle timeout) |
| Allowed-host protection | any SSR route | Covered by `npm run test:server`: unknown `X-Forwarded-Host` → 400, internal Host without rewrite → 400 | Untested on Builder |

## Angular `allowedHosts` and the Builder proxy

Builder delivers requests with `Host: <internal ADC host>`, the public host only in
`X-Forwarded-Host`, and `X-Forwarded-Proto: https`. Angular SSR 22 protects against
SSRF by validating, in `AngularAppEngine.handle`:

- the `Host` header,
- `X-Forwarded-Host` (and `Forwarded: host=`), but only when listed in `trustProxyHeaders`
  — untrusted `x-forwarded-*` headers are stripped with a one-time warning,
- the hostname of the reconstructed request URL.

Every checked hostname must match `allowedHosts` (exact names or `*.domain` wildcards;
ports are ignored). The allowlist is the union of `security.allowedHosts` in
`angular.json` and the engine options, which default to the `NG_ALLOWED_HOSTS` and
`NG_TRUST_PROXY_HEADERS` environment variables. A non-matching host returns **HTTP 400**
from every Angular-rendered route (Express routes such as `/api/health` still return 200).

Observed failures behind the local proxy simulator:

| Configuration | Result |
|---|---|
| Unmodified `ng new --ssr` server (`allowedHosts: []`) | `400 Header "host" with value "adc-internal.builder.invalid:3106" is not allowed.` Direct requests fail too: `Header "host" with value "localhost:3106" is not allowed.` |
| `NG_ALLOWED_HOSTS=localhost`, `NG_TRUST_PROXY_HEADERS=x-forwarded-host,x-forwarded-proto` | Still `400 Header "host" with value "adc-internal.builder.invalid:3106" is not allowed.` Trusting `X-Forwarded-Host` adds a check; it does not replace the `Host` check. |

The internal Builder host name is not a documented, stable value, so allowing it
would require a broad wildcard. Instead `src/server.ts`:

1. Trusts only `x-forwarded-host` and `x-forwarded-proto` (`trustProxyHeaders`), so Angular
   builds `https://<public host>/…` request URLs.
2. Copies the first `X-Forwarded-Host` value into `Host` before Angular validates the request.
   Angular still validates the result against the allowlist, so a forged forwarded host
   cannot select a host outside it.
3. Passes an explicit allowlist: `NG_ALLOWED_HOSTS` when set, otherwise
   `localhost, 127.0.0.1, *.builderapps.dev`. `'*'` is never used.

| Variable | Default | Purpose |
|---|---|---|
| `NG_ALLOWED_HOSTS` | `localhost,127.0.0.1,*.builderapps.dev` | Comma-separated public hosts. Replaces the default. **Recommended:** set it to your app's exact Builder hostname (and any custom domain); `*.builderapps.dev` is a shared multi-tenant domain. |
| `NG_TRUST_PROXY_HEADERS` | `x-forwarded-host,x-forwarded-proto` | Proxy headers Angular trusts. `*` is rejected by Angular. |
| `BUILDER_USE_FORWARDED_HOST` | `true` | Set `false` to disable the Host rewrite (Angular then validates the internal Host and returns 400 behind Builder). |

Only enable the rewrite behind a proxy that overwrites client-supplied
`X-Forwarded-*` headers, as Builder does. The `*.builderapps.dev` default is derived
from the current Builder Stage/Production DNS zone; confirm your app's hostname in the
Portal and set `NG_ALLOWED_HOSTS` through Portal **Variables**.

### Form Origin check

Angular has no built-in form/server-action CSRF mechanism, so `POST /form` is an Express
handler that requires the browser `Origin` host (including port) to equal the public request
host (`Host` after the rewrite above, i.e. `X-Forwarded-Host`). Missing or mismatched
Origins return 403. The scheme is not compared because TLS terminates at the proxy.

## Deployment contract

```yaml
components:
  - name: web
    role: web
    platform: nodejs
    platformVersion: "24"
    path: /
    run:
      port: 8080
      start: PORT=8080 node dist/angular-ssr/server/server.mjs
      healthCheckPath: /api/health
```

The Builder build installs dependencies and runs `npm run build` (`ng build`), which
produces `dist/angular-ssr/browser` and `dist/angular-ssr/server`. The server binds
`0.0.0.0` (override with `HOST`). The Angular CLI build needs `devDependencies`
(`@angular/build`); whether the hosted build keeps them is untested.

## Deploy

- **Portal:** fork this repository, then follow the
  [Portal quickstart](https://builder.appservice.azure.com/docs/quickstarts/portal/) to create
  an app from your GitHub repository (branch `main`, repository root). Set `NG_ALLOWED_HOSTS`
  to the app hostname under **Variables**, deploy, and wait for a successful terminal status.
- **CLI:** follow the Builder CLI quickstart and run `builder app create` from the repository root.

Then run `scripts/verify.ps1 -BaseUrl https://<your-app-hostname>`.
Set Maximum replicas = 1 only if you add in-memory state; this sample keeps none.

## Run locally

Requires Node.js 24 and PowerShell 7 for the verification script.

```sh
npm ci --ignore-scripts
npm run build
npm test              # component and helper unit tests (Vitest)
npm run test:server   # integration tests against the built server with Builder-like headers
PORT=4000 npm start   # PowerShell: $env:PORT = "4000"; npm start
```

`npm run dev` starts the Angular dev server; it is not the deployed server.

### Verify

```powershell
pwsh -NoProfile -File .\scripts\verify.ps1 -BaseUrl http://localhost:4000
```

To approximate the Builder request path, run a forwarding proxy that rewrites `Host`
to an internal name and sets `X-Forwarded-Host`/`X-Forwarded-Proto`, then run
`verify.ps1` against the proxy URL. The script prints `PASS …` lines and ends with
`All Angular SSR checks passed.`

## Proxy caveats observed locally

- Without the forwarded-host handling, every Angular route returns 400 behind the proxy
  (see the table above). Express routes are unaffected, so the health check alone
  does not reveal the problem.
- Angular logs a one-time warning that the untrusted `x-forwarded-for` header was
  removed; this sample does not use client IPs.
- Builder adds `Cache-Control: no-store, no-transform` when the app sets none. Static
  assets from `dist/angular-ssr/browser` are served with a one-year `max-age`.
- `/api/stream` sends `Cache-Control: no-store, no-transform` and `X-Accel-Buffering: no`
  and flushes each chunk.

## Resources

- [Angular SSR guide](https://angular.dev/guide/ssr)
- [Angular SSRF protection and trusted proxy headers](https://angular.dev/best-practices/security#preventing-server-side-request-forgery-ssrf)
- [App Service Builder documentation](https://builder.appservice.azure.com/docs/)
- [Contributing](CONTRIBUTING.md) · [Code of Conduct](.github/CODE_OF_CONDUCT.md) ·
  [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE.md)
