# Connect your personal Gmail (send-only)

ReachDesk uses the official Gmail API with Google OAuth for desktop apps: system browser, loopback redirect on
`127.0.0.1`, state validation and PKCE (handled by `google-auth-oauthlib`). It requests:

| Scope | Why |
|---|---|
| `https://www.googleapis.com/auth/gmail.send` | send the approved messages (Google lists it as a *sensitive* scope) |
| `openid`, `https://www.googleapis.com/auth/userinfo.email` | show which account is connected and bind approvals to it |

It never requests inbox, contacts, drafts, modify, delete or full-mail scopes, and never automates the Gmail web
interface. Never type your password, an app password, cookies, verification codes or tokens into ReachDesk, a chat
or a file; you sign in on Google's own page.

Checked against Google's documentation on 19 Dec 2026:
[scopes](https://developers.google.com/workspace/gmail/api/auth/scopes),
[users.messages.send](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send),
[OAuth for desktop apps](https://developers.google.com/identity/protocols/oauth2/native-app),
[token expiry](https://developers.google.com/identity/protocols/oauth2#expiration).

## Create your OAuth client (one time, about 10 minutes)

1. Open https://console.cloud.google.com/ and create a project, e.g. *ReachDesk personal*.
2. APIs & Services → Library → **Gmail API** → Enable.
3. Google Auth Platform (OAuth consent):
   * Branding: app name *ReachDesk (personal)*, your Gmail as support and developer contact.
   * Audience: **External**, publishing status **Testing**, add your Gmail address as a **test user**.
   * Data access: add the three scopes above.
4. Clients → Create client → Application type **Desktop app** → Create → **Download JSON**.
5. Save the file as `~/.reachdesk/secrets/google_oauth_client.json` (Windows:
   `%USERPROFILE%\.reachdesk\secrets\google_oauth_client.json`). On macOS/Linux: `chmod 600` it.

## Connect

* Settings → **Connect Gmail**, or `./reachdesk.sh sender connect`.
* Your browser opens Google's consent screen. Because the app is in Testing, Google warns that it is unverified;
  that is expected for your own client. Approve.
* ReachDesk verifies the granted scopes and the account email, stores the refresh token in your operating system's
  credential store (macOS Keychain, Windows Credential Manager, GNOME Keyring/KWallet), and shows the account.
  If no credential store is available it refuses to store tokens. You can still send for one session with
  `./reachdesk.sh sender run --live --session-only`, which keeps tokens in memory until the process exits.

Connecting does **not** turn on live mode and does not convert any simulation approval.

## Token expiry, reconnecting, switching accounts

* In *Testing* status Google issues refresh tokens that expire after 7 days. When that happens the sender pauses
  with *Gmail authentication failed*; reconnect and resume.
* Before every live dispatch the sender checks the token's account and scopes at Google's token-info endpoint.
* Connecting a different account invalidates all pending live approvals.

## Disconnect and revoke

* Settings → **Disconnect** deletes the local token and invalidates pending live items.
* Settings → **Revoke access** (or `./reachdesk.sh sender revoke`) asks Google to revoke the token, then deletes it.
* You can also remove access at https://myaccount.google.com/permissions.

## Limits to know

Google's `gmail.send` permission lets the holder send to anyone. ReachDesk restricts recipients in its own sender
code (sealed evidence + signed single-use approvals + final message inspection). A stolen token or a compromised
computer is outside that protection; keep the laptop locked and revoke if in doubt.
