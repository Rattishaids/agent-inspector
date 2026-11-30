# Final public demo verification

The public demo is **https://agent-inspector-4951d.web.app/**. Firebase Hosting serves the application and all recorded mission assets. Its availability is independent of the developer’s laptop. The GitHub repository’s About website points to this origin.

1. Open the public website.
2. Select **Continue as Guest**.
3. Open the Guided Demo using **Watch Agent Inspector in action**, then **Present full network**.
4. Select **Blocked operation**, **On-device assessment**, **Clean recovery** and **Validated result** to inspect the recorded experiment.

The Emergent Intelligence Lab opens from the public homepage. Local installation commands in the README apply to running the full independent Inspector on a trusted host.

## App Check diagnosis

A fresh installed headed Chrome session received HTTP 403 with status `PERMISSION_DENIED` and message `App attestation failed.` at the App Check exchange endpoint. It made zero model requests.

Authenticated project inspection verified the registered Web app’s Enterprise site key matched the judging configuration. The key is score based, restricts traffic to `agent-inspector-4951d.web.app`, and has no testing override. App Check uses a one-hour token lifetime and a minimum valid score of **0.5**. The Firebase Web API key permits the App Check, AI Logic, Identity Toolkit and Secure Token APIs. The Auth domain list includes the public Hosting origin.

A separate, bounded reCAPTCHA diagnostic in installed headed Chrome returned a valid token for the correct hostname and action `fire_app_check`, with a risk score of **0.3**. This supports a risk-based rejection of the automated verification browser. It is a separate provider assessment and does not reveal the score of every rejected Firebase exchange. The exchange’s generic error does not include its risk score.

The production client initializes the registered Enterprise provider. Its AI client still sets `useLimitedUseAppCheckTokens: true`. The SDK obtains the inference request’s limited-use token separately from the client’s ordinary attestation preflight. Fresh successful limited-use exchange and model execution were not established in this verification. The recorded hybrid mission retains its original SDK evidence.

The threshold and enforcement settings were retained. Firebase billing remains disabled. Recorded playback, the browser planning fixture and the read-only research lab remain accessible after guest sign-in even when live advisory attestation fails. An optional live advisory can still be unavailable to a particular browser or because of provider quotas. [Firebase risk-threshold guidance](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider) · [AI Logic App Check](https://firebase.google.com/docs/ai-logic/app-check)

## Public checks

Fresh Chrome sessions verified real anonymous signup and session lookup over HTTPS without developer credentials or debug tokens. The guest identity contained no email or linked provider. Refresh preserved access. Sign-out restored the entry screen.

Desktop and mobile checks exercised the original incident explanation, identical protected-state digests, operation 81’s recorded ON_DEVICE receipt, dependency blast radius, replacement lineage and twelve orders at USD 27.45. A separate fresh mobile context entered directly at the Emergent Lab, refreshed it and navigated to the flagship recording. The browsers attempted zero loopback or model requests. Hosted local-service paths returned HTTP 404.

The 476-event journal and all 21 SDK receipts match the accepted release byte for byte. Unit tests passed all 145 cases, and the judging production build passed. The accepted 33-case Chrome regression suite covers the application source, which is unchanged by this documentation release. New public browser checks cover current Hosting delivery and guest access at desktop, laptop and mobile sizes.

[Sanitized verification receipt](evidence/final-public-access.json) · [Screenshots](screenshots/README.md) · [Accepted guest release receipt](evidence/judging-guest-release.json)
