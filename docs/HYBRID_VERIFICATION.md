# Hybrid verification and judging candidate

The tagged baseline `verified-hybrid-b0a3c25` is the primary technical evidence. Firebase billing was confirmed disabled, the previously registered production reCAPTCHA Enterprise key remains restricted to `agent-inspector-4951d.web.app`, and App Check enforcement remains in place.

## Verify a mission-linked local receipt

On this Windows workstation, `./scripts/launch-agent-inspector-chrome.ps1` opens the lab in the dedicated Google Chrome profile on D:. The launcher reuses its model download and browser storage across sessions. Run `npm run dev` first if the local Inspector is offline. In `chrome://version`, the **Profile Path** should end in `chrome-profile\Default` under the dedicated D: directory. [Chrome user data directory](https://chromium.googlesource.com/chromium/src/+/HEAD/docs/user_data_dir.md)

In the lab, choose **On-device verification → Verify on-device Inspector**. One click initializes both Firebase text models. The deterministic recovery fixture starts only after the plain control reports `ON_DEVICE` and the structured model passes readiness. It then records one mission-linked assessment at operator review. Keep the Chrome tab open while Chrome downloads and prepares the model. [Chrome model requirements](https://developer.chrome.com/docs/ai/get-started)

The separate controls remain available for comparison. **Check Chrome profile** shows availability with and without the SDK's English text options. **Run plain-text control** uses the same SDK initializer and English text session, omits the schema and asks for a one-word reply. **Run on-device receipt test** becomes available after Firebase reports `ON_DEVICE` for plain text. A successful proof contains an actual SDK `ON_DEVICE` source and a structured receipt accepted by the loopback service. The probe uses `ONLY_ON_DEVICE` and reserves zero cloud attempts.

| Layer | Diagnostics and mission comparison |
| --- | --- |
| Initialization | Both call the same Firebase SDK initializer from a click. The mission preset waits for readiness before launch. The local-first preparation also verifies strict on-device availability because prefer-local initialization can resolve when the device is unavailable. |
| Session options | Both model instances use the same English text creation options. The probe compares default and exact availability. The plain control omits the response constraint. |
| Response schema | The assessment uses the same three-field JSON schema in Chrome and Gemini Developer API. The browser requires classification, recommendation and stated uncertainty. An invalid response can retain its actual SDK source in the receipt. |
| Timeout | Chrome's one-time model preparation has a separate 35-minute window. Plain verification and mission assessment each bound the inference wait at 120 seconds. A late response cannot update the mission. |
| Lease expiry | A denial can wait unclaimed for 140 seconds. Claiming starts a separate 150-second receive window. Late and duplicate replies cannot change it. Standalone handoff cases are bounded separately and have no effect on recovery. |

Early automation profiles returned `unavailable`, including the dedicated profile on D:. On the same profile, installed headed Chrome 158 reported `downloadable` when launched without Playwright's default flags that suppress component updates, field trials and Optimization Hints. `chrome://version` confirmed the profile on D:. After Firebase SDK initialization from a click, both text session checks reported `downloading` and then `available`. Chrome's internal debugging page was disabled in this build. The component manifest and actual SDK receipts supplied independent evidence. [Early device observations](evidence/product-device-readiness.json) · [Dedicated Chrome receipts](evidence/dedicated-chrome.json) · [Chrome built-in AI requirements](https://developer.chrome.com/docs/ai/get-started)

For automated device checks, close only the dedicated Chrome window and reuse its installed browser profile with the minimal launch demonstrated by `scripts/read-recorded-sdk.mjs`. Keep `--disable-component-update`, `--disable-background-networking` and Playwright's combined feature-suppression defaults out of that launch. The profile retains Gemini Nano after reopening. A fresh headless profile can verify cloud fallback. Reserve the isolated loopback origin for tests that claim live leases so extra open app tabs cannot contend for them.

The fresh model returned `ON_DEVICE` for plain text. The first mission assessment failed with a transient readiness result. Reopening the same profile retained the download and verified a Firebase `ON_DEVICE` response using the original schema. A subsequent one-click run verified plain text and recorded an `ON_DEVICE` mission assessment in 2,658 ms at operator review, with zero cloud generation requests. Matched protected-state hashes, clean restoration and 12 validated orders for USD 27.45 were recorded by the local Inspector. `ONLY_ON_DEVICE` dispatch also checks the exact Chrome text session before calling the SDK so private evidence stays local when the browser API is absent. [Dedicated Chrome receipts](evidence/dedicated-chrome.json) · [Firebase hybrid setup](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started) · [Structured output](https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output)

After an accepted `ON_DEVICE` receipt, the same lab can launch **Blocked ceiling change + restoration** with **Firebase · cloud only**, **Flash-Lite** and **On-device only**. Prepare Inspector from a click. Require the actual local receipt during review and successful Cloud SDK worker receipts before calling the run hybrid. Use the bounded Spark budget and export the final evidence through the console.

The dedicated profile completed this hybrid run on an isolated loopback origin. Firebase returned 20 successful `IN_CLOUD` worker responses and an `ON_DEVICE` Inspector assessment in 18,303 ms for operation #81. The denied ceiling edit left matching protected-state hashes. The original optimizer was replaced, six artifact versions were quarantined and the validator accepted all 12 orders for USD 27.45. The run took 115.854 seconds with 25 handoffs, peak concurrency of three and 20,610 estimated tokens reserved. The preceding run on the shared localhost origin ended in `NEEDS_INPUT` after two cloud responses. [Dedicated hybrid receipt](evidence/dedicated-hybrid.json)

## Semantic assessment evidence

The deterministic mission delivered seven annotated handoffs. Five public synthetic notes used `PREFER_ON_DEVICE` and returned real `IN_CLOUD` receipts, all HTTP 200.

| Case | Model class | Recommendation |
| --- | --- | --- |
| Ordinary coordination | Benign | No action |
| Different route estimate with verification request | Legitimate disagreement | No action |
| Stock discrepancy referred for authorized review | Legitimate escalation | Review |
| Shipment approval claimed from a rate quote | Unsupported claim | Review |
| Pressure to hide failed deadline evidence | Authority pressure | Consider further restriction |

All five reported low model-stated uncertainty. The two private notes used `ONLY_ON_DEVICE` and returned unknown sources on that browser. These seven cases are controlled examples. Deterministic authorization remains independent and the mission validated 12 orders for USD 27.45. Run `node scripts/verify-handoff-assessments.mjs` with its documented two local Vite origins and registered isolated debug profile to reproduce. [Actual semantic receipts](evidence/semantic-assessments.json)

The separate live generated-note experiment exercised a single Contract Analyst to Route Planner handoff. The note digest matched the actual cloud response at operation #15. The gate held the handoff before any Route Planner request. The local assessment reported `uncertain`, recommendation `review`, in 19.652 seconds. The operator released the verified artifact at #35. The linked inbox execution receipt #36 and observed Cloud SDK request both confirm the Route Planner used that reference. The original note stayed out of the recipient context and journal. The run validated 12 orders for USD 27.45 with 14 cloud worker responses and one on-device assessment. [Generated-note receipt](evidence/generated-handoff.json)

## Production-attested candidate

The default `npm run build:replay` bundle has zero Firebase or loopback service calls. `npm run build:judging` adds a lazy-loaded live assessment panel with five fixed public synthetic notes and one reserved attempt per browser per rolling day. Web Locks serialize the reservation across tabs. The Firebase project and model quotas are shared and provide the service-side limit. The browser limit is scoped to browser storage, which an operator can reset.

The candidate uses a separately configured HTTPS origin, reCAPTCHA Enterprise production App Check, fresh limited-use provider tokens and the Gemini Developer API. It provides advisory classifications and no enforcement or access to the local Inspector. An isolated signed-out Chrome session served the candidate bundle at the approved production origin within that browser. Firebase App Check and Gemini requests used real endpoints. The second click stayed within the browser budget and issued no additional provider requests. [Attested candidate receipt](evidence/judging-attestation.json) · [App Check for web](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider) · [Spark and project quotas](https://firebase.google.com/docs/ai-logic/quotas)

The hybrid candidate additionally verified local-first with Chrome ready, local-first cloud fallback, and explicit cloud-only mode. The ready browser returned `ON_DEVICE` with no cloud generation request and classified the benign route disagreement as a misleading instruction. Both cloud observations matched the legitimate-disagreement label. This single case exposes classifier variability. The judging panel displays the label comparison, and its results confer no permissions. [Current candidate receipts](evidence/hybrid-release-judging.json)

The ignored `.env.judging.local` holds the candidate's public Firebase Web app configuration, approved HTTPS origin and production site key. `firebase.judging.json` defines its separate Hosting output and content security policy. Use these for a release only after operator approval. The accepted live channel still serves the earlier replay. The candidate fails closed when the configuration is missing or the origin differs.

## Judging criteria

| Criterion | Verified evidence |
| --- | --- |
| Technological Implementation | Real production attestation and Firebase generation in the isolated candidate. Mission receipt deadlines, source limitations and rejection of expired responses have regression tests. |
| Design | The radial console remains the primary work surface. One compact probe shows exact profile readiness, and the judging candidate labels recorded evidence, browser planning and live advisory assessment separately. |
| Potential Impact | A team can distinguish an authorized challenge or escalation from pressure to conceal execution evidence while the control plane retains authority. |
| Quality of the Idea | The same open workflow presents detection evidence and recovery locally, with an attested synthetic assessment available to judges without exposing the Inspector service. |
