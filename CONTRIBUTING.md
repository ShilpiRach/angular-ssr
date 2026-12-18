# Contributing to App Service Builder: Angular SSR sample

This project welcomes contributions and suggestions.

## Contributor License Agreement

Most contributions require a Contributor License Agreement (CLA) declaring
that you have the right to grant us the rights to use your contribution.
See [Microsoft Contributor License Agreements](https://cla.opensource.microsoft.com/).
Follow any CLA instructions shown on your pull request.

## Code of Conduct

This project follows the
[Microsoft Open Source Code of Conduct](.github/CODE_OF_CONDUCT.md).

## Issues and feature requests

Search [existing issues](https://github.com/ShilpiRach/angular-ssr/issues)
before opening a new one. Include reproduction steps, expected and actual
behavior, Node.js/npm versions, operating system, and sanitized logs.
For larger changes, open an issue to discuss the proposal first.

Do not include credentials, private environment values, or other sensitive
information. For security concerns, follow [the security policy](SECURITY.md)
instead of opening a public issue.

## Development and pull requests

1. Fork the repository and create a branch for your change.
2. Install locked dependencies with `npm ci --ignore-scripts`.
3. Keep the sample standalone, small, and free of external service dependencies.
4. Add or update tests for behavior changes and update the README feature matrix.
5. Run the checks below and describe the changes and results in your pull request.

```sh
npm run build
npm test
npm run test:server
```

For routing, host, or startup changes, also start the production server and run:

```powershell
$env:PORT = "4000"; npm start
pwsh -NoProfile -File .\scripts\verify.ps1 -BaseUrl http://localhost:4000
```

Preserve the `/api/health` response, the startup contract in `builder.yaml`,
and the allowed-host and Origin protections in `src/server.ts`.
Do not commit `node_modules/`, `dist/`, environment files, credentials, or logs.
