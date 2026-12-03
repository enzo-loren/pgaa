# PGAA — Agent Governance UI demo

Standalone extraction of the original React/TypeScript governance console. It runs entirely in the browser with synthetic examples. No real user accounts, production endpoints, AWS, Cognito, or backend are required.

## Local
```sh
npm ci
npm run dev
npm run build
npm run preview
```

## GitHub Pages
Select **Settings → Pages → Build and deployment → Source: GitHub Actions**, then run the **Deploy demo to Pages** workflow (or push to main). The site is intended for the project path `/pgaa/` and uses relative assets and hash routes.

## Demo behavior
The UI uses the original API client with an injected in-memory transport, not network requests. All roles are enabled for demonstration. Agent creation, credential issue/revoke, configuration, tool review, limits, rules, tariffs and approval changes are simulated in memory; reload resets them. Simulation, AWS discovery and audit evidence are illustrative, not real security checks. Demo credentials cannot be used against a real service. No production infrastructure or original repository history is included.

The original UI is in `src/`; mock responses live in `src/mock/backend.ts`. The original production authentication is intentionally omitted. The existing logout button resets the demo.
