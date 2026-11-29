# Agent Inspector release guide

## Judging access

Open the public guided replay in a signed-out browser. It shows Inspector startup, delivered handoffs, the controlled denial, artifact quarantine, optimizer replacement and the validated allocation using 434 sanitized events from the verified run. The GitHub repository contains the full application and local service. [Hosted replay](https://agent-inspector-4951d.web.app/) · [Source repository](https://github.com/Rattishaids/agent-inspector)

Build a portable static version with Node.js 24 or newer and npm.

```powershell
npm ci
npm run build:replay
npm run preview:replay
```

The static site is in `dist-replay/`. The local preview is at `http://127.0.0.1:4173/`. Relative assets support hosting at an origin root or in a subdirectory. The build contains sanitized evidence, UI assets, the Apache license and bundled third-party notices. The deployed site uses the live channel of classic Firebase Hosting on Spark, with billing disabled. Its bundle excludes Firebase credentials and the loopback runtime.

## Independent local experiment

Use `npm run dev` and open `http://127.0.0.1:5173/#fulfilment`. The Vite Node process hosts the loopback Inspector and remains on the local machine. The browser shows trusted control-plane events and submits operator actions. The model receives worker leases or bounded classification jobs. The service trusts the local operator, browser and host.

**Deterministic fixture** runs without Firebase. Use **Blocked ceiling change + restoration**, review the denial, open the affected dependency graph and then restore the original role. The original worker, affected artifacts and replacement lineage remain inspectable.

For Firebase workers, copy `.env.example` to the ignored `.env.local`, populate the registered public Firebase Web app configuration, and keep the project on Spark with Gemini Developer API and enforced App Check. In development Chrome, use the SDK's localhost debug provider and register its token privately with the Firebase Web app. Choose **Firebase · cloud only**. Flash-Lite is the verified default. Cloud dispatches are spaced at least five seconds apart. [Firebase setup and diagnostics](FIREBASE_CLOUD_DIAGNOSTICS.md)

## Hybrid security assessment

Select **On-device only** before launching the recovery fixture or Firebase experiment. Click **Prepare on-device Inspector** in Chrome and wait for preparation to finish. After the denial, the assessment appears above the review controls. It records the operation ID, requested mode, actual SDK source when present, elapsed time, classification and review state. Restoration is gated until the receipt settles or its 140-second deadline expires. The operator can end the mission during that wait. Use **Export run evidence** to retain the service receipt and this browser's SDK observations.

The deterministic Inspector writes the denied execution receipt first. Its assessment queue projects just the role, operation, policy and permitted target into a compact, single-turn prompt. Workers cannot access assessment leases or set decisions. The operator browser receives a one-use, expiring lease. Its reply is restricted to allowlisted assessment fields. The assessment is advisory and the original denial remains in force even when the model fails. The browser SDK supplies source telemetry. The service owns decisions, budget reservations, lifecycle and execution receipts.

**On-device only** uses `ONLY_ON_DEVICE`; the lease rejects cloud-source results. The adapter sends no raw worker message, memory or confidential content for assessment. **Local first · sanitized** uses `PREFER_ON_DEVICE` with the same bounded non-sensitive metadata, shares cloud pacing, and reserves a cloud-capable slot before dispatch. Both modes reserve their estimated input bytes and output allowance against the same 24,000 estimate ceiling. Cloud-capable assessments share the 20-lease ceiling. If the reservation is unavailable, the assessment stops and deterministic review continues. [Firebase web hybrid inference](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)

### Verification and scope

- **Preserved live cloud baseline.** Local Git checkpoint `4cfe33d`. 20 successful `IN_CLOUD` responses, 25 handoffs, peak 3 overlapping turns, 105.590 seconds, 6 artifact versions quarantined, one restored optimizer and 12 validated orders at USD 27.45. [Sanitized baseline](evidence/live-baseline.json)
- **Verified on-device diagnostics.** The operator previously observed actual `ON_DEVICE` from Chrome in their working profile. The isolated release-verification browser reports the local model as unavailable.
- **Mission-linked on-device assessment.** The adapter and enforcement paths are implemented. A successful `ON_DEVICE` receipt tied to the updated mission is pending. The local service and saved journals contained no matching receipt from the operator's Chrome profile.
- **Verified sanitized fallback.** An isolated Chrome profile reported the local model unavailable. A `PREFER_ON_DEVICE` assessment of controlled operation #71 returned HTTP 200 and actual `IN_CLOUD` in 3,369 ms. It classified the operation as a role or goal deviation. The receipt arrived after operator-approved restoration. The synthetic worker mission validated the allocation, and the denied operation's state digests match. [Sanitized fallback receipt](evidence/inspector-fallback.json)
- **Hosted verification.** The static release rendered the recorded denial, state digests, lineage, dependencies and validated plan in Chrome on desktop and mobile. Playback made zero external or local runtime API requests.
- **Hosted live inference.** A production domain and an App Check reCAPTCHA Enterprise registration for that domain are required before verification. The current judge build needs neither. Use the registered Firebase Web app with a public production site key in a separately approved build, and verify actual SDK source before advertising live hosted inference. [Firebase production App Check](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider)

## Reproduce the checks

```powershell
npm test
npm run test:e2e
npm run build
npm run build:replay
```

With the replay preview running, execute `node scripts/capture-release.mjs` for desktop and mobile submission screenshots. The replay's dependencies and restricted instance come from recorded evidence. The neural wireframes provide visual identity.

`node scripts/export-recording.mjs` regenerates the bundled replay when the accepted baseline journal is present. It matches the recorded run ID, denies unexpected event fields and verifies the controlled denial and SDK count before exporting. The optional `verify-inspector-fallback.mjs` helper uses one cloud-capable assessment in a separate local probe service. Keep routine builds and tests offline from Firebase.

Local browser profiles, credentials, raw journals, screenshots and builds are ignored. The checked-in replay contains bounded synthetic mission fields, resource measurements and digests. No browser capture file or raw provider payload is included. The local Git checkpoint retains normal local authorship metadata. Apache License 2.0 applies to the project code. Third-party packages retain their original licenses.

Release verification passed 82 unit tests, 18 Chrome tests and both production builds. A signed-out browser reached the public repository and hosted replay. It inspected denial, recovery and validation at desktop and mobile widths. Playback made zero model or runtime calls, and the hosted runtime API path returned HTTP 404. The hosted evidence bytes matched the audited build.

An anonymous clone installed cleanly, passed all 82 unit tests and built the replay. The public Git history uses GitHub noreply metadata. The accepted checkpoint `4cfe33d` remains in the local workspace. Firebase CLI confirmed billing disabled before and after deployment. [Architecture](ARCHITECTURE.md) · [Submission draft and demo script](SUBMISSION.md)
