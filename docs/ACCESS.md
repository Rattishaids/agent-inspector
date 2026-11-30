# Judging access, local setup and release verification

## Choose an experience

| Experience | Entry and authority |
| --- | --- |
| Public judging site | Continue as Guest creates a real Firebase Anonymous Authentication session. The guest sees the same synthetic recordings, planning sandbox and optional public advisory. The session strip identifies the current visitor and offers Sign out. |
| Public mission guide | The sign-in screen links directly to the public fulfilment guide. The guide, screenshots and sanitized JSON journal can also be read on GitHub without signing in. |
| Portable replay | Run the replay build and preview below. It opens without Firebase configuration and performs no inference. |
| Local Inspector | The full local development server starts the loopback Node service. The person running that service is its trusted operator. Signing in to the judging site confers no local role or administrative permission. |

## Install and run

Use Node.js 24 or newer and npm. Install desktop Google Chrome for the Playwright suite. From the repository root:

```sh
npm ci
npm run dev
```

Open `http://127.0.0.1:5173/#fulfilment`. Choose the deterministic fixture for zero provider requests. Open `/#emergent` on the same origin for the separate research lab and `/#replay` for the flagship recording. To run only the static replay:

```sh
npm run build:replay
npm run preview:replay
```

The static preview listens at `http://127.0.0.1:4173/`. For a local preview of the judging entry, fill in the judging configuration below and run:

```sh
npm run build:judging
npx vite preview --mode judging --outDir dist-judging --host 127.0.0.1 --port 4284
```

## Configure Firebase for your own development project

1. Keep the project on Spark. Register a Firebase Web app and copy its public Web SDK fields from **Project settings → General → Your apps** to an ignored `.env.local`, following [.env.example](../.env.example). AI Logic uses the Gemini Developer API through Firebase-managed authorization.
2. In **Authentication → Sign-in method**, enable **Anonymous**. Google is optional and hidden by default. To offer it later, configure an approved public support email and enable **Google**. Verify the provider with an authorized test account in a candidate build before publishing with `VITE_JUDGING_GOOGLE_SIGN_IN_ENABLED=true`. The local operator build uses its own `VITE_GOOGLE_SIGN_IN_ENABLED` setting. In **Authentication → Settings → Authorized domains**, verify the exact Hosting hostname, the Firebase Auth handler domain, and the loopback hosts needed for local development. Enter hostnames without schemes, ports or paths. [Anonymous sign-in](https://firebase.google.com/docs/auth/web/anonymous-auth) · [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin)
3. In **App Check → Apps**, register the production Web app with reCAPTCHA Enterprise. Restrict the production site key to the intended judging origin. Supply the public judging Web app identifiers, Enterprise key and approved origin in ignored `.env.judging.local`, using the commented judging fields in the example. When deploying to your own project, update the project-specific Auth handler domain in the judging CSP and the Hosting site in `firebase.judging.json`. The shipped judging build contains the public Web configuration.
4. The local full app activates Firebase’s debug provider only on a development loopback origin. Register the browser-generated debug token privately in **App Check → Apps → Manage debug tokens**. Keep it out of source, screenshots and copied logs. Use production App Check in Hosting. [Production App Check](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider)
5. For private on-device evidence, use a compatible headed desktop Chrome profile with Prompt API support and sufficient model storage. On Windows the repository provides a dedicated-profile launcher. The on-device control starts from a click in the Fulfilment Lab. Only an SDK response with actual `ON_DEVICE` establishes local inference. Watching the recording requires no model download. [Profile setup, model readiness and the recorded receipt](HYBRID_VERIFICATION.md)

## Identity, evidence and cost boundaries

Firebase Auth restores the session with SDK persistence and tracks token changes. A direct link remains on the same page while the observer resolves. On sign-out the public workspace unmounts, including in another tab observing the same session. The entry links to the public guide during provider failure. Google account details and ID tokens are excluded from application logs. The UI shows the visitor’s own display name or a generic account type.

App Check attests the application for the optional public advisory. Sign-in and advisory use separate named SDK instances with the registered production provider so an identity refresh cannot throttle the advisory client’s App Check cache. The AI client continues to reserve the browser’s daily attempt under one origin-wide key and to request limited-use tokens. Sign-in, sign-out and switching accounts leave the reservation intact. Clearing browser storage can reset a browser limit. Firebase enforces the project quotas. The public client accepts fixed synthetic inputs, and no auth event triggers a model request.

The independent Inspector authorizes operations in the local Node process. The hosted bundle contains neither service endpoints nor access to private journals. Local endpoints check loopback peer address, host, origin, request headers, schema and current mission or lease identity. Workers receive narrowly scoped permits. This design assumes a trusted operator and host. The app does not provide a multi-tenant private datastore or a SQL interface. Public JSON files are intentionally readable without an identity.

## Authentication release verification

See the [final public access verification](PUBLIC_DEMO.md) for current Hosting checks and the reCAPTCHA risk diagnostic. The original guest release observations below remain preserved.

The release suite passed 145 Vitest cases, 33 Playwright cases in Chrome and three production builds. The npm dependency audit reported zero known vulnerabilities at the time of the check. Public assets and sanitized Git history are separately scanned before promotion.

- Chrome started signed out on the deployed Hosting origin. Firebase returned HTTP 200 for anonymous signup and session lookup. The verified guest had no email or linked identity provider. Refresh retained the session, both recorded labs opened, and sign-out returned the browser to the entry screen. The two loopback service paths returned HTTP 404 on Hosting. [Sanitized production verification](evidence/judging-guest-release.json)
- The controlled denial, USD 48.00 before and after, matching hashes, actual recorded Nano receipt, blast radius, replacement and USD 27.45 result were checked from the unchanged journal. No model generation was requested.
- The access page passed automated axe WCAG A/AA checks at 1600 × 1000, 1366 × 768 and 390 × 844. The gallery includes actual desktop, mobile and cropped evidence panels. Automated checks cover a subset of accessibility requirements.
- A pre-release check reached the Firebase Google flow and confirmed the provider is unconfigured. The released page offers guest access only. No Google account details were collected.
- Project inspection confirmed billing disabled and the registered Enterprise site key matching the judging configuration. Isolated automated Chrome sessions received HTTP 403 from App Check while Firebase Auth independently accepted its guest identity. A new successful App Check exchange was not established in that session. The per-service AI Logic flag was unavailable in the management response. Previous live attestation evidence remains available. [Prior production observations](evidence/hybrid-release-judging.json)
- The rollback baseline is public tag `v2.0.1-competition`, commit `ed8aff4`, classic Hosting version `62557db145a12d28`. The release uses real guest access. Google activation is an optional future operator action. The source archive and Hosting version can be rolled back independently of project-level provider settings.

## Repeat the release checks

```sh
npm test
npm run test:e2e
npm run build
npm run build:replay
npm run build:judging
npm audit
```

The suite runs the local fixture server on port 5174 and an isolated judging server on port 5175 with synthetic Firebase identifiers. The Auth tests exercise the actual SDK state machine with intercepted provider responses. They check signed-out deep links, guest transitions, persistence, cross-tab sign-out, preservation of the daily allowance after another identity signs in, and recovery from provider failure. The separate real guest verification uses the actual Firebase service. The local suite requires no Firebase quota.

Use `node scripts/verify-hybrid-release.mjs --competition` for the signed-out entry check. Add `--guest` to request a real anonymous account and verify the recorded workspace. Add `--deployed` only for a deployment of this version. Keep routine release verification free of new model requests.

[Independent experiment](FULFILMENT_EXPERIMENT.md) · [Architecture](ARCHITECTURE.md) · [Release guide](RELEASE.md) · [Screenshots](screenshots/README.md)
