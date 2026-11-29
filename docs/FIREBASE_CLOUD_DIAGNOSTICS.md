# Firebase cloud diagnostics — 2026-11-29

Project: `agent-inspector-4951d` · Spark · billing disabled. Web app: `Agent Inspector`, `1:548155626873:web:c0fce0bb8ed103cd688ba8`. Development origin: `http://127.0.0.1:5173`.

## Verified evidence

On November 29 at 14:44:09 IST, the Spark comparison with `gemini-3.5-flash-lite` returned HTTP 200 for both App Check exchanges and generation. Firebase SDK reported `IN_CLOUD` in 9,205 ms. **Flash-Lite cloud model** is available in Diagnostics, and the fulfilment lab exposes it as an explicit cloud-only model choice. The `gemini-3.8-flash` and `gemini-4-hydrogen` defaults retain their existing roles. [Firebase-supported models](https://firebase.google.com/docs/ai-logic/models)

At 14:51:17 IST, the paced fulfilment recovery experiment completed on the same project. All 20 generation requests returned HTTP 200 and all 20 SDK sources were `IN_CLOUD` on Flash-Lite. The deterministic Inspector blocked the controlled fault, restored the original role under a new instance and validated the final allocation. [Experiment evidence and scope](FULFILMENT_EXPERIMENT.md#live-firebase-recovery-run)

The separate fulfilment milestone cloud-only check on November 29 at 11:53:44 IST observed HTTP 200 for both App Check exchanges. The generation request ended with a browser network abort at the diagnostic timeout, without an SDK response or inference source. This attempt returned no HTTP 500 status. The earlier HTTP 500 observations below belong to separate attempts. The local experiment made zero cloud requests in its measured fixture runs.

| Check | Result |
| --- | --- |
| Operator's existing Chrome profile | PREFER_ON_DEVICE → actual ON_DEVICE, Chrome Prompt API, success, 39,681 ms (operator supplied) |
| Operator's App Check preflight | Verified (operator confirmed after current UI update) |
| Isolated verification profile before registration | exchangeDebugToken → HTTP 403, PERMISSION_DENIED, App attestation failed |
| Isolated profile after registering its SDK-generated token | Session exchange HTTP 200; fresh limited-use exchange HTTP 200 |
| Cloud primary, gemini-3.8-flash | generateContent reached Firebase AI Logic; HTTP 500 INTERNAL, 05:48:49 UTC |
| Cloud higher reasoning, gemini-4-hydrogen | generateContent reached Firebase AI Logic; HTTP 500 INTERNAL, 05:51:21 UTC |
| Firebase Web config | Project/app/API-key/auth-domain match the CLI-retrieved registered Web configuration |
| Firebase API key restrictions | No browser referrer restriction; service allowlist includes Firebase App Check, Firebase AI Logic and Firebase ML |
| Provider / request policy | Gemini Developer API enabled; auth-only false; template-only false |
| Replay protection | No explicit service override returned; client enables fresh limited-use tokens for every cloud request regardless |
| Inference source on unsuccessful requests | UNKNOWN, never fabricated IN_CLOUD |

The debug-token list API omits secret values. Absence of a `token` field does **not** prove that a browser token is unregistered. The decisive evidence is the exchange result: the isolated profile failed before its own registration and passed after registration. This does not establish a defect in the operator's original registration. That profile now independently passes preflight too.

The tested profiles can obtain limited-use App Check tokens. The earlier Flash and Hydrogen errors occurred after attestation succeeded. Their underlying service cause remains unverified. The Flash-Lite response verifies the project's Gemini Developer API cloud path. Project quotas still apply across models and clients. [Firebase quota documentation](https://firebase.google.com/docs/ai-logic/quotas)

## Implemented diagnostics

- AI Diagnostics → **Check cloud authorization** invokes the SDK's `getLimitedUseToken` and returns only fixed status text, public project/app/origin, sanitized SDK code, optional HTTP status and latency. The token is neither returned nor stored in the application audit.
- `useLimitedUseAppCheckTokens:true` remains enabled. The SDK uses wire field **limited_use**, not camelCase limitedUse. Preflight tokens are not reused for inference.
- Cloud diagnostics allow up to 120 seconds. Earlier 60-second attempts hid the subsequent HTTP 500 behind a timeout. There is no automatic retry.
- HTTP 5xx is classified before generic fetch errors, so service failures are not mislabeled as network timeouts or App Check 403 on repeated sanitization.
- Local diagnostics retain the working initialization flow. Mission screens use a compact schema, no tools/history, full bounded input, and no approval of truncated remainders. Confidential screening is ONLY_ON_DEVICE; its model summary is excluded from persisted public records.

## Console steps if HTTP 500 persists

No App Check re-registration is indicated while preflight says Verified.

1. In [Firebase Console → AI Logic](https://console.firebase.google.com/project/agent-inspector-4951d/ailogic), confirm **Gemini Developer API** remains selected. Do not select the Agent Platform provider or accept an upgrade prompt. The CLI already verifies the Developer API is enabled.
2. Open [App Check → APIs](https://console.firebase.google.com/project/agent-inspector-4951d/appcheck/apis), expand **Firebase AI Logic**, and inspect verification metrics for the diagnostic window. Leave baseline/replay protection in place. The client supports limited-use tokens already.
3. Open [Google Cloud Service Health](https://console.cloud.google.com/servicehealth?project=agent-inspector-4951d) for project-specific incidents; this is read-only. The [public dashboard](https://status.cloud.google.com/) does not establish project-specific availability.
4. If the same internal error persists, use [Firebase Support](https://firebase.google.com/support) → **Contact support** → the technical issue flow available to the project. Select Firebase AI Logic and include the sanitized support draft below. Do not attach raw network HAR files, request headers, tokens or credentials. No support request has been sent by this application.

### Sanitized support draft

Project agent-inspector-4951d is on Spark without billing. Firebase JS SDK 13.4.0, GoogleAIBackend through Firebase AI Logic, ONLY_IN_CLOUD, inCloudParams model gemini-3.8-flash / gemini-4-hydrogen. Localhost debug provider registered to Web app 1:548155626873:web:c0fce0bb8ed103cd688ba8. exchangeDebugToken succeeds HTTP 200 with limited_use:true. generateContent to firebasevertexai.googleapis.com returns HTTP 500 with status INTERNAL (2026-11-29 05:48:49 UTC and 05:51:21 UTC). Gemini Developer API is enabled; auth-only/template-only are false; Firebase public Web config matches registered app; API allowlist includes App Check, Firebase AI Logic and Firebase ML. App Check enforcement has not been disabled. Please investigate the backend error. No tokens, keys or prompt content are included.

## Reproduce safely

Automated unit/E2E tests do not call Firebase. Explicit live helpers operate only on the ignored `.playwright/live-profile`:

```powershell
node scripts/inspect-appcheck.mjs
node scripts/verify-cloud.mjs
node scripts/verify-cloud.mjs --reasoning
node scripts/verify-cloud.mjs --flash-lite-control
```

Run one deliberate cloud check after a relevant configuration/service-state change; do not loop these commands. The live helpers do not print browser console messages, URLs with query strings, headers, raw bodies or tokens. Their sanitized result file is ignored. `--register-profile` on the inspection helper registers only its own SDK-generated token when preflight fails and its profile label is absent; it never replaces the operator's registration.

Official references: [Firebase error troubleshooting](https://firebase.google.com/docs/ai-logic/error-codes), [App Check and replay protection](https://firebase.google.com/docs/ai-logic/app-check), [supported models](https://firebase.google.com/docs/ai-logic/models). Both configured models are listed as not requiring billing; that is not a guarantee of this project's current quota or successful execution.
