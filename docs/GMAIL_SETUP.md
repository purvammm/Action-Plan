# Connect your personal Gmail (send-only)

Gmail is optional: everything else, including simulated sending, works without it. The laptop app and the cloud
server connect differently; the cloud steps are in [On the cloud server](#on-the-cloud-server-030) below.

On the laptop, ReachDesk uses the official Gmail API with Google OAuth for desktop apps: system browser, loopback
redirect on `127.0.0.1`, state validation and PKCE (handled by `google-auth-oauthlib`). It requests:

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

## On the cloud server (0.3.0)

On the server, Gmail is **off** until you switch it on (`REACHDESK_GMAIL_ENABLED=0` in `/etc/reachdesk/reachdesk.env`).
The sender service runs its own small authorization endpoint behind Caddy at `/oauth/gmail/start` and
`/oauth/gmail/callback`. It uses PKCE (S256), a nonce and a single-use state that expires after 10 minutes, asks for
offline access with the same three scopes, checks the granted scopes and the account (and, if you set
`REACHDESK_OWNER_GMAIL`, that it is that account), and stores the refresh token encrypted (AES-GCM): the key is on
the boot disk in a folder only the sender's user can open, the ciphertext on the data volume. The web service never
sees the token, the backups never contain it, and a restore always starts disconnected.

1. **A new Google Cloud project in Personal mode.** Google's Personal mode limits the app to the Google Account that
   created it, needs no verification, shows no "unverified app" screen and does not have the 7-day token expiry of
   Testing apps. It is a one-time choice for a new project; an existing project cannot be switched
   ([Google: app audience](https://support.google.com/cloud/answer/15549945), checked 20 Dec 2026).
2. Enable the **Gmail API** in that project.
3. **A Web application client** (not Desktop): Clients → Create client → *Web application*, and under *Authorized
   redirect URIs* add exactly `https://NAME.duckdns.org/oauth/gmail/callback` (your address; Google requires HTTPS and a
   real domain name, not an IP address, which is why the server needs the Duck DNS name). If Personal mode's one-page
   setup made a Desktop client, create the Web application client as well in the same project. Not verified here:
   whether every Personal-mode project offers the Web application type. If yours does not, use an *External* app in
   *Testing* with yourself as test user instead; it works the same, but Google ends the token after 7 days, so the
   dashboard will ask you to reconnect weekly.
4. Download the client JSON, upload it to Cloud Shell (menu → *Upload*), copy it to the VM and install it:
   ```
   scp -i ~/.ssh/reachdesk client_secret_*.json ubuntu@PUBLIC_IP:
   sudo reachdesk-admin gmail-client ~/client_secret_....json
   ```
   It checks that it is a Web application client with the right redirect URI, installs it as
   `/etc/reachdesk/secrets/sender/google_oauth_client.json` (readable only by the sender) and reminds you to delete the
   uploaded copies.
5. Switch it on: in `/etc/reachdesk/reachdesk.env` set `REACHDESK_GMAIL_ENABLED=1` and
   `REACHDESK_OWNER_GMAIL=you@gmail.com`, then `sudo systemctl restart reachdesk.target`.
6. Connect: Settings → Gmail → *Connect* (asks for Face ID first) → Google's page → allow. You come back to ReachDesk
   with the account shown. If you started from the Home Screen app, iOS may finish in Safari instead; then open the app
   again and confirm the waiting connection there (it is not used until you confirm).

Connecting does not turn on live mode. Live mode, and every batch, still need your explicit approval. Disconnect and
Revoke work as on the laptop (Settings → Gmail). Google's Standard Tier for the Gmail API has no charge and needs no
billing account; ReachDesk's few sends a day are far inside it
([Google: usage tiers](https://developers.google.com/workspace/guides/quota-usage-tiers)).

