# Running ReachDesk on Windows

For Windows 10 or 11 with Chrome or Edge. The code goes in `C:\Users\<you>\ReachDesk` and your private data in
`C:\Users\<you>\.reachdesk`; both stay outside OneDrive. ReachDesk starts in **simulation mode with Gmail
disconnected**: nothing can reach anyone until you complete section 7.

All commands below go into **PowerShell** (Start menu → type `PowerShell` → open *Windows PowerShell* or *Terminal*).
Paste one block at a time.

## 1. Install Python (once)

Either:

* Go to https://www.python.org/downloads/windows/, download the **Windows installer (64-bit)** for Python 3.12 or
  3.13, run it, tick **Add python.exe to PATH**, click **Install Now**; or
* run `winget install -e --id Python.Python.3.12`

Close PowerShell, open a new window, and check:

```powershell
py --version
```

You should see `Python 3.12.x` (or 3.13.x). If `py` is not found, try `python --version`.

## 2. Download ReachDesk (once)

```powershell
cd $env:USERPROFILE
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Invoke-WebRequest -UseBasicParsing https://github.com/purvammm/Action-Plan/archive/refs/heads/reachdesk.zip -OutFile reachdesk.zip
Expand-Archive reachdesk.zip -DestinationPath . -Force
Rename-Item Action-Plan-reachdesk ReachDesk
cd ReachDesk
```

(Browser alternative: download that zip, right-click → *Extract All*, rename the folder to `ReachDesk`, open it,
then *File → Open Windows PowerShell* or right-click → *Open in Terminal*. Then run
`Get-ChildItem -Recurse | Unblock-File` once so Windows does not warn about the scripts.)

## 3. Install (once, 1–3 minutes)

In the `ReachDesk` folder:

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

`-ExecutionPolicy Bypass` applies to this one run only; it does not change your system setting. You should see
`Using Python 3.12.x`, a block of settings that includes `"os_credential_store": true`, then a green **Installed.**
Running it again is safe.

## 4. Try the demo (optional, 1 minute)

```powershell
.\reachdesk.bat demo
```

Your browser opens `http://127.0.0.1:8766` with invented companies (`.example` addresses) and a fake transport, so
nothing can be sent. Look at *Find people*, *Remote from India*, *Review & schedule* and *Results*. To stop: click the PowerShell
window, press **Ctrl+C**, then **Y**. `.\reachdesk.bat demo --reset` rebuilds the demo from scratch.

## 5. Start your desk

```powershell
.\reachdesk.bat
```

* The browser opens `http://127.0.0.1:8765`. **Keep the PowerShell window open**: it is ReachDesk. Closing it stops it.
* The top bar should read *Simulation mode*, *Gmail: not connected*, *Sender running (simulation)*.
* Closed the browser? In a second PowerShell window: `cd $env:USERPROFILE\ReachDesk; .\reachdesk.bat open`

Next time you can also double-click `reachdesk.bat` in the `ReachDesk` folder.

## 6. First session

1. **Settings.** Check *Target roles* (add custom roles if you like) and *Voice* (greeting, sign-off, signature).
   Leave the paid connectors off.
2. **Find people.** Tick fields, contact types, views and countries, or leave a group on *All*, then
   **Run search**. The search runs in the background; reopen *Find people* to see progress, or watch the log in a
   second PowerShell window:

   ```powershell
   Get-Content "$env:USERPROFILE\.reachdesk\logs\discovery.log" -Tail 5 -Wait -Encoding UTF8
   ```

   (Ctrl+C stops watching, not the search.)
3. Click a person to see the sources. Where the drawer asks, click **This approach suits their role** only for
   people a short enquiry suits.
4. Tick people with a usable address → **Draft enquiries for selected**. Open a draft (**Open**), read it and edit
   if you like.
5. **Review & schedule:** tick the rows you want (keyboard: `j`/`k` move, `x` selects, `o` opens) →
   **Preview schedule** → **Freeze selected for approval** → read every message → tick *I have read every
   message* → **Approve and schedule these N emails**.

In simulation mode the fake transport stores only a fingerprint of each message. *Results* counts these as
*accepted simulated*; nothing leaves your computer.

## 7. Before sending real email (when you are ready)

1. **Create your own Google sign-in client** (about 10 minutes):
   1. https://console.cloud.google.com/ → create a project, e.g. *ReachDesk personal*.
   2. *APIs & Services → Library* → **Gmail API** → **Enable**.
   3. *Google Auth Platform*: **Branding**: app name *ReachDesk (personal)* and your Gmail address.
      **Audience**: *External*, status *Testing*, add your Gmail address under *Test users*.
      **Data access**: add `https://www.googleapis.com/auth/gmail.send`, `openid` and
      `https://www.googleapis.com/auth/userinfo.email`.
   4. *Clients* → **Create client** → type **Desktop app** → **Create** → **Download JSON**.
2. **Move the downloaded file** (delete older `client_secret_*.json` files in Downloads first):

   ```powershell
   Move-Item "$env:USERPROFILE\Downloads\client_secret_*.json" "$env:USERPROFILE\.reachdesk\secrets\google_oauth_client.json"
   ```

3. **ReachDesk → Settings → Connect Gmail.** Google's sign-in page opens. Pick your Gmail. Google warns that the
   app is unverified: that is your own client in *Testing*, so click **Continue**, then allow. The token is stored
   in Windows Credential Manager, never in a file. Never type your password into ReachDesk or a chat.
4. **Settings:** set the daily and hourly ceilings and tick **Ceilings confirmed**. Under *Outreach rules*, read
   and tick **GMAIL** and each region you will email (`EU_EEA` for Sweden or Germany, `IN`, `SG`, `AE`, `US`, …).
   Switch on **Live mode**, then click **Start live sender**.
5. **Review & schedule:** choose **LIVE (Gmail)** in the mode menu, select 3–5 drafts, **Freeze**, read,
   **Approve**. Earlier simulation approvals never turn into real emails.
6. Keep ReachDesk running and the laptop awake during the send windows (the schedule shows them in IST and in
   the recipient's time). A missed window goes back to review; nothing is sent in a burst later.

Google expires tokens for apps in *Testing* after 7 days. When the sender pauses with *Gmail authentication
failed*, click **Connect Gmail** again.

## Everyday use

| To | Do |
|---|---|
| Start | double-click `reachdesk.bat`, or `.\reachdesk.bat` in PowerShell |
| Reopen the browser | `.\reachdesk.bat open` |
| Stop | Ctrl+C in the ReachDesk window, then Y (or close the window) |
| Pause all sending | the red **Pause all sending** button, or `.\reachdesk.bat pause` (`.\reachdesk.bat pause --off` resumes) |
| Disconnect / revoke Gmail | Settings → Gmail connection, or https://myaccount.google.com/permissions |
| Back up | Settings → **Write backup** (saved in `%USERPROFILE%\.reachdesk\backups`) |
| Find people again | Find people → **Run search**, or `.\reachdesk.bat find` |
| Optional job search | Job search (optional) → turn it on → **Run job search**, or `.\reachdesk.bat discover --tasks` |

**Automatic daily search (optional):** Task Scheduler → *Create Basic Task* → Daily, 07:30 → *Start a program*:
Program `C:\Users\<you>\ReachDesk\reachdesk.bat`, Arguments `find`, Start in `C:\Users\<you>\ReachDesk`.
Companies checked in the last 14 days are skipped, so a daily run only reads what is new or due.

**Updating ReachDesk:** your data lives in `.reachdesk`, separate from the code. Rename the old code folder
(`Rename-Item $env:USERPROFILE\ReachDesk ReachDesk-old`) and repeat steps 2 and 3. Upgrading from 0.1.0 copies
your database first; see [MIGRATION.md](MIGRATION.md) for what changes and how to roll back.

## If something goes wrong

| You see | Fix |
|---|---|
| `running scripts is disabled on this system` | Use the exact command in step 3. |
| `Python 3.10 or newer was not found` | Do step 1, then open a **new** PowerShell window. |
| `ReachDesk is not installed yet` | Run step 3 inside the `ReachDesk` folder. |
| `WinError 10048` or "address already in use" | ReachDesk is already running: `.\reachdesk.bat open`. Or use another port: `.\reachdesk.bat serve --port 8770`. |
| `This sign-in link was already used` or `Not signed in` | `.\reachdesk.bat open` |
| A security warning when double-clicking `reachdesk.bat` | Run it from PowerShell, or run `Get-ChildItem -Recurse \| Unblock-File` once in the folder. |
| Installing dependencies fails | Check your internet connection or proxy and run step 3 again. |

**Manual install** (if `install.ps1` will not run), from the `ReachDesk` folder:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m reachdesk setup
.\.venv\Scripts\python.exe -m reachdesk serve
```

## What has been tested

`install.ps1` was run end to end under PowerShell 7.7.1 (fresh install, re-run, and the no-Python message), but on
Linux, not on Windows. Windows PowerShell 5.1 and `reachdesk.bat` have not been executed; the batch file is checked
for Windows line endings and plain ASCII. If a step fails, copy the exact error text.
