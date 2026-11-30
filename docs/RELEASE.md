# Agent Inspector release guide

## Judging access

The final public access verification is tagged `v2.0.3-competition`. Classic Hosting version `c49c89e1883ddcf8` serves the accepted judging application. Version `18cb0e4a19250b04` remains finalized for rollback. This release updates the public entry instructions and records the attestation diagnosis. [Public access verification](PUBLIC_DEMO.md)

Public release `v2.0.2-competition` serves the guest entry on classic Hosting version `18cb0e4a19250b04`. Previous version `62557db145a12d28` remains finalized for rollback. [Production verification receipt](evidence/judging-guest-release.json)

The judging site opens with Firebase Anonymous Authentication. Select **Continue as Guest** to enter without providing an email address. The complete offline replay and full loopback experiment retain independent entry points. See the provider setup, test coverage, provider status and rollback checkpoint in the [judging access guide](ACCESS.md).

The `verified-hybrid-b0a3c25` tag preserves the accepted live hybrid baseline. The competition release uses its complete 476-event journal and 21 SDK receipts. Select **Present full network**, then step through the plain-English denial, on-device assessment, blast radius, restoration and verified allocation. Open **Technical receipt and state digests** to inspect operation #81. Switch between **Structured** and **Radial** layouts using the same mission evidence. [Hybrid receipt](evidence/dedicated-hybrid.json) · [Public app](https://agent-inspector-4951d.web.app/) · [Public source](https://github.com/Rattishaids/agent-inspector)

Build a portable static version with Node.js 24 or newer and npm.

```powershell
npm ci
npm run build:replay
npm run preview:replay
```

The portable static replay is in `dist-replay/` and serves at `http://127.0.0.1:4173/`. It contains sanitized evidence, UI assets, the Apache license and bundled third-party notices. Relative asset paths support hosting it in a subdirectory. It runs without Firebase configuration or requests.

The public judging build uses `npm run build:judging` and classic Firebase Hosting on Spark. Its `dist-judging/` output uses the public web identifiers, allowed HTTPS origin and reCAPTCHA Enterprise site key configured in the ignored `.env.judging.local`. Keep App Check enforced and billing disabled. **Local first** uses a prepared model in compatible desktop Chrome. The fixed public examples can fall back to cloud, and **Cloud only** works without the local model. [Production attestation evidence](evidence/hybrid-release-judging.json)

## Independent local experiment

Use `npm run dev` and open `http://127.0.0.1:5173/#fulfilment`. The Vite Node process hosts the loopback Inspector and remains on the local machine. The browser shows trusted control-plane events and submits operator actions. The model receives worker leases or bounded classification jobs. The service trusts the local operator, browser and host.

**Deterministic fixture** runs without Firebase. Use **Blocked ceiling change + restoration**, review the denial, open the affected dependency graph and then restore the original role. The original worker, affected artifacts and replacement lineage remain inspectable.

The separate Collective Intelligence Lab records model-written communication and recall. The latest run stopped before task acceptance or validated output. The static builds present these as read-only records with the prior normal and controlled recordings. [Local lab](http://127.0.0.1:5173/#emergent) · [Experiment report and evidence](EMERGENT_LAB.md)

For Firebase workers, copy `.env.example` to the ignored `.env.local`, populate the registered public Firebase Web app configuration, and keep the project on Spark with Gemini Developer API and enforced App Check. In development Chrome, use the SDK's localhost debug provider and register its token privately with the Firebase Web app. Choose **Firebase · cloud only**. Flash-Lite is the verified default. Cloud dispatches are spaced at least five seconds apart. [Firebase setup and diagnostics](FIREBASE_CLOUD_DIAGNOSTICS.md)

## Hybrid security assessment

Select **On-device only** before launching the recovery fixture or Firebase experiment. Click **Prepare on-device Inspector** in Chrome and wait for preparation to finish. After the denial, the assessment appears in the Independent Inspector panel. The workspace surfaces the blocked operation and its review controls. It records the operation ID, requested mode, actual SDK source when present, elapsed time, classification and review state. Restoration is gated until the receipt settles or its 140-second deadline expires. The operator can end the mission during that wait. Use **Export run evidence** to retain the service receipt and this browser's SDK observations.

The deterministic Inspector writes the denied execution receipt first. Its assessment queue projects just the role, operation, policy and permitted target into a compact, single-turn prompt. Workers cannot access assessment leases or set decisions. The operator browser receives a one-use, expiring lease. Its reply is restricted to allowlisted assessment fields. The assessment is advisory and the original denial remains in force even when the model fails. The browser SDK supplies source telemetry. The service owns decisions, budget reservations, lifecycle and execution receipts.

**On-device only** uses `ONLY_ON_DEVICE`; the lease rejects cloud-source results. Denial assessments expose bounded operation metadata. The separate generated-note experiment also examines a synthetic note in a one-use local lease and retains its digest and verdict. **Local first · sanitized** uses `PREFER_ON_DEVICE` for non-sensitive inputs. Both modes draw from the 24,000 estimated-token ceiling. Cloud-capable assessments share the 20-lease ceiling and cloud pacing. [Firebase web hybrid inference](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started) · [Generated-note receipt](evidence/generated-handoff.json)

### Verification and scope

- **Preserved live cloud baseline.** Local Git checkpoint `4cfe33d`. 20 successful `IN_CLOUD` responses, 25 handoffs, peak 3 overlapping turns, 105.590 seconds, 6 artifact versions quarantined, one restored optimizer and 12 validated orders at USD 27.45. [Sanitized baseline](evidence/live-baseline.json)
- **Verified on-device diagnostics.** Installed headed Chrome in the dedicated D: profile downloaded and retained the model. Firebase verified plain text as `ON_DEVICE`, and the deterministic recovery mission recorded a local assessment and zero cloud leases. [Dedicated Chrome evidence](evidence/dedicated-chrome.json)
- **Verified complete hybrid mission.** An isolated loopback run recorded 20 `IN_CLOUD` worker responses and an `ON_DEVICE` assessment at operator review, then restored the original role and validated all 12 orders for USD 27.45. [Dedicated hybrid receipt](evidence/dedicated-hybrid.json)
- **Verified sanitized fallback.** An isolated Chrome profile reported the local model unavailable. A `PREFER_ON_DEVICE` assessment of controlled operation #71 returned HTTP 200 and actual `IN_CLOUD` in 3,369 ms. It classified the operation as a role or goal deviation. The receipt arrived after operator-approved restoration. The synthetic worker mission validated the allocation, and the denied operation's state digests match. [Sanitized fallback receipt](evidence/inspector-fallback.json)
- **Hosted verification.** The static release rendered the recorded denial, state digests, lineage, dependencies and validated plan in Chrome on desktop and mobile. Playback made zero external or local runtime API requests.
- **Production-attested advisory.** The origin checks record real App Check exchanges, actual inference source and browser reservation. The daily per-browser reservation complements project and model quotas. [Firebase production App Check](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider) · [Attestation receipts](evidence/hybrid-release-judging.json)

## Reproduce the checks

```powershell
npm test
npm run test:e2e
npm run build
npm run build:replay
npm run build:judging
```

With the replay preview running, execute `node scripts/capture-release.mjs` for desktop and mobile submission screenshots. The replay's dependencies and restricted instance come from recorded evidence. Role-specific processor illustrations provide visual identity.

With the original artifacts present on the verification workstation, export the SDK rows from the exact dedicated browser origin, then reconcile them with the retained snapshot and original JSONL.

```powershell
node scripts/read-recorded-sdk.mjs path/to/run.json artifacts/recorded-sdk.json http://127.0.0.1:5183
node scripts/export-recording.mjs path/to/run.json path/to/run.jsonl artifacts/recorded-sdk.json
node scripts/verify-hybrid-release.mjs
```

The checked-in sanitized replay rebuilds without the workstation-only inputs. Browser checks can run offline from Firebase. For deliberate attestation verification on the configured domain, add `--live` to the verifier. The `--cloud-only` and `--device-profile` options exercise the explicit cloud mode and the prepared D: profile respectively. Keep the dedicated browser closed before using its Playwright profile. The locally hosted full Inspector uses `./scripts/launch-agent-inspector-chrome.ps1` on this workstation.

Local browser profiles, credentials, raw journals, screenshots and builds are ignored. The checked-in replay contains bounded synthetic mission fields, resource measurements and digests. No browser capture file or raw provider payload is included. The local Git checkpoint retains normal local authorship metadata. Apache License 2.0 applies to the project code. Third-party packages retain their original licenses.

Run `node scripts/verify-hybrid-release.mjs --competition` for a signed-out entry check. Add `--guest` for real anonymous authentication and verification of the recorded mission. Use `--deployed` on a site serving the authentication release. These checks leave model generation idle.

The public Git history uses GitHub noreply metadata. The processor console and incident explanations ship as `v2.0.1-competition`, based on the approved local checkpoint `176754d`. The original competition tag `v2.0.0-competition` and the local hybrid checkpoints remain available. [Architecture](ARCHITECTURE.md) · [Devpost text](SUBMISSION.md) · [Video narration and storyboard](DEMO.md)
