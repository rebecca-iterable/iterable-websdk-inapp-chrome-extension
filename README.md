# iterable-websdk-inapp-chrome-extension
A Chrome extension that shows Iterable in-app/in-browser messages **in the extension's toolbar popup**, like a cash-back or offer popup. Messages are fetched with the Iterable Web SDK for a known user, and the extension icon shows a badge when messages are available. Click the icon to see them.

(Optionally, messages can also be shown as an overlay on the website. See [Display modes](#display-modes). A Chrome extension is **not** needed to show in-app messages on your own site: there you install the Web SDK directly. This extension exists to show them in the popup, and to demo on sites you don't control.)

No code edits are needed to configure it. API key, email, package name and JWT are entered on the extension's **Options page** and stored in the browser (`chrome.storage.local`).

**Contents**
- [Demo guide for SAs / SCs](#demo-guide-for-sas--scs)
- [Build and load the extension](#1-build-and-load-the-extension)
- [Settings](#2-settings)
- [Customer setup (own JWT endpoint)](#option-b-customer-setup-your-own-jwt-endpoint---recommended)
- [View it in action](#3-view-it-in-action)

---

## Demo guide for SAs / SCs

Use this to show a prospect or customer how Iterable in-app messages can be surfaced in a **browser extension popup** (and, optionally, on a website) for a known user, without building anything on their side.

### What you need
- A project with a **JWT-enabled Web (JavaScript) API key**, and its **JWT secret**.
- A test user in the project (an email you can send to).
- The **package name** used for web in-app messages in that project.
- Chrome, Node.js and npm.

### One-time setup (about 5 minutes)
1. Clone this repo, then run `npm install && npm run build`.
2. In `manifest.json`, set `matches` to the site you want to demo on (e.g. `"*://*.customer.com/*"`; default is `fiterable.iterabledemo.com`).
3. Open `chrome://extensions/`, turn on **Developer mode**, click **Load unpacked**, and select this folder.
4. Open the extension's **Options** page and enter the API key, test user email, and package name.
5. Choose **Paste a JWT (quick demo)** and paste a JWT generated for the test user's email (see [Option A](#option-a-demo-pasted-jwt)).
6. Click **Save**.

> After changing `manifest.json` or rebuilding, click the reload button on the extension in `chrome://extensions/`. After changing Options, just refresh the demo page.

### Running the demo
1. In Iterable, create (or reuse) a **web in-app message**. It can be an HTML message, or a JSON-only message with fields like `heading`, `message` and `btn` (see [Display modes](#display-modes)).
2. Send it as a **test/proof** to the test user's email, or trigger it with a campaign targeting that user.
3. Open the target site in Chrome and refresh. The extension icon gets a **badge** with the number of messages.
4. Click the extension icon. The message(s) appear in the popup, where you can click through or **Dismiss** them.
5. Walk through the story: the message is fetched via the Iterable Web SDK for a known user, authenticated with a JWT, and surfaced in the extension popup.

### Suggested talking points
- The message is delivered via the **Iterable Web SDK**. On a customer's own site they install the SDK directly (no extension) and messages display on the page. The extension is for showing them in a browser-extension popup instead.
- The popup supports both **HTML** messages and **JSON-only** messages, so the customer can control how data-driven offers (e.g. "15% cash back") look.
- The user is identified by email, and requests are authenticated with a **JWT**. The JWT secret stays server-side in a real implementation (see [Customer setup](#option-b-customer-setup-your-own-jwt-endpoint---recommended)).
- Link handling, close button and offsets are configured in `content/iterable-demo.js` (`getInAppMessages(...)`) and can be tweaked to match a customer's design.

### Troubleshooting
| Symptom | Check |
|---|---|
| No badge / popup is empty | Make sure you're on a site that matches `manifest.json`, then refresh the page. The popup only shows messages for the current tab. Check that Display mode is **Toolbar popup**. |
| Nothing appears | Refresh the page. Open DevTools console. The extension logs a warning for missing settings and an error if the SDK or JWT request fails. |
| Worked before, now stops | The pasted JWT probably expired. Generate and paste a new one in Options. |
| Console says settings are missing | Open Options and fill in API key, email and package name, then Save. |
| 401 / auth errors | JWT is for the wrong email, signed with the wrong secret, expired, or the API key isn't JWT-enabled. |
| Message already seen | In-app messages that were already shown/consumed may not show again. Send a new test message. |
| Extension not running on the site | The site doesn't match the `matches` pattern in `manifest.json`. Update it, rebuild/reload and refresh. |
| Code changes have no effect | Run `npm run build` again and reload the extension. |

### Before sharing with a customer
Don't send them your API key or JWT. Point them to [Customer setup](#option-b-customer-setup-your-own-jwt-endpoint---recommended) so they use their own key and JWT endpoint.

### Building this for production (what a customer needs to change)
This repo is a **demo**. It's a good reference for the Iterable parts, but a customer who wants in-app messages in their own browser-extension popup needs to change the following before shipping it.

**Reuse as-is (the Iterable parts)**
- Fetch the user's messages with the Web SDK (`getInAppMessages`) using a Web API key and a JWT.
- Render each message's HTML in a sandboxed iframe, and handle `iterable://dismiss` and link clicks (see `popup.js`).
- Call `trackInAppConsume` when the user dismisses a message, so it leaves their queue.
- Keep designing the message content in Iterable. The template HTML is what the user sees.

**Change for production**

| Area | In this demo | What a customer should do |
|---|---|---|
| JWT | Pasted into Options (expires, secret handled by hand) | Use their own JWT endpoint ([Option B](#option-b-customer-setup-your-own-jwt-endpoint---recommended)). The JWT secret never goes in the extension. |
| API key | Typed into Options | Use their own JWT-enabled **Web** API key. Don't commit it or ship it in a shared file. |
| User identity | Email typed into Options | Get the signed-in user from their own login (for example, a sign-in flow in the extension), then pass that email to `setEmail`. |
| Where messages are fetched | A content script on the site in `manifest.json` `matches`. This is deliberate, so the demo is scoped to one website (the badge and popup only show up there) and you need to be on that page, refreshed. | Fetch from the extension itself, for example when the popup opens, so no matching website is needed. The Web SDK ran in an extension popup page in a test against a mock (fetch and Dismiss both worked), but this isn't built into this demo and wasn't tried against a real Iterable project. The background service worker wasn't tested. |
| Events | Only `trackInAppConsume` (Dismiss) is sent | Also send open, click and close events (`trackInAppOpen`, `trackInAppClick`, `trackInAppClose`) so campaign reporting is accurate. |
| Styling | Demo layout in `popup.html` / `popup.js` (width, side-by-side cards, Dismiss row) | Restyle to match their brand and extension UX. |
| Permissions | `storage` plus optional host permissions | Request only the permissions they need (their JWT endpoint and `api.iterable.com`). |
| Distribution | Loaded unpacked in Developer mode | Publish through the Chrome Web Store or deploy internally. |

A customer who wants messages on their **own website** doesn't need an extension. They install the Web SDK on the site and it shows the message as an overlay.

---

## 1. Build and load the extension
1. In the `matches` array in `manifest.json`, enter the website URL where the in-app message should be displayed (default: `*://fiterable.iterabledemo.com/*`). After changing it, reload the extension in `chrome://extensions/`.
2. Install dependencies and build the content script bundle (`dist/` is gitignored, so this is required after every fresh clone or code change):
   ```
   npm install
   npm run build
   ```
   Use `npm run watch` to rebuild automatically while editing.
3. Go to `chrome://extensions/`, enable Developer mode, click "Load unpacked", and select this folder.
4. Open the extension's **Details > Extension options** (or right-click the extension icon > Options) and fill in the settings (see below).

## 2. Settings
| Setting | Description |
|---|---|
| Iterable Web (JavaScript) API key | The client-side Web API key. For JWT authentication, it must be a JWT-enabled key. |
| User email | The Iterable user who will receive the in-app message. |
| Package name | Must match the package name used for your web in-app messages. |
| Display mode | **Toolbar popup** (default) shows messages when you click the extension icon (like a cash-back popup), with a badge on the icon when messages are available. **On the page** shows the message as an overlay on the website (the Web SDK paints it). See [Display modes](#display-modes). |
| JWT source | Either a pasted JWT (demo) or your own JWT endpoint (customer setup). See below. |

### Display modes
Choose in **Options > Display mode**, save, then refresh the website.

- **Toolbar popup (default):** nothing is painted on the page. Instead, the extension icon shows a badge with the number of messages. Click the icon to see them in a popup, where each one has a **Dismiss** button.
  - One message is shown in a single column. Two or more are scaled down and shown side by side, so you can see several at once.
  - HTML messages are shown as designed (links open in a new tab, `iterable://dismiss` closes the message).
  - **JSON-only** messages (no HTML, e.g. a custom-payload message with `heading`, `message`, `btn`, `signuplink`/`website`, `backgroundColor`) are shown as a simple card built from those fields.
  - The **Dismiss** button consumes the message in Iterable, so it won't come back (send a new test message to show it again). A message's own `iterable://dismiss` link (e.g. "Maybe later") only hides it until the next page refresh. The popup doesn't send open/click/close events back to Iterable.
- **On the page (overlay):** the Iterable Web SDK paints the message on top of the site. Only HTML in-app messages are shown (the SDK skips messages with empty HTML).

### Option A: Demo (pasted JWT)
1. Generate a JWT for the user's email, signed with the Iterable JWT secret, at [jwt.io](https://jwt.io):
   - **Decoded header** (leave as default):
     ```json
     { "alg": "HS256", "typ": "JWT" }
     ```
   - **Decoded payload**: use the current time (`date +%s` on Mac/Linux) for `iat`, and 24 hours later for `exp`. Example (issued Dec 23, 2026, 1:03 PM PST):
     ```json
     {
       "email": "your-test-user@example.com",
       "iat": 1798059827,
       "exp": 1798146227
     }
     ```
   - **Verify signature**: paste the Iterable JWT secret into the secret box. If you get an "invalid" error, uncheck **secret base64 encoded**.
   - Copy the encoded token on the left.
2. In Options, choose **Paste a JWT (quick demo)** and paste the token.
3. Because the JWT expires after 24 hours, generate a new one if messages stop appearing.

### Option B: Customer setup (your own JWT endpoint) - recommended
The JWT secret must stay on your server and never go into the extension. Instead, host an endpoint that generates JWTs, and the extension calls it whenever the SDK needs a token (including refreshes).

Endpoint contract:
```
GET https://your-server.example.com/generateJWT?email=<user email>
200 OK
{ "token": "<signed JWT>" }
```
Your server signs the JWT with your Iterable JWT secret for that email (see Iterable's JWT docs for the required claims and maximum lifetime). A plain-text JWT response body is also accepted.

Steps:
1. Build and host the endpoint (any language/host). For local testing, `http://localhost:<port>/generateJWT` works.
2. In Options, choose **My JWT endpoint**, enter the URL, and click Save. Chrome will ask for permission to contact that server. Allow it.
3. The endpoint must be reachable from the browser. Once you grant permission, the extension's service worker fetches the token directly, so the endpoint doesn't need CORS headers. (Local testing: `http://localhost:<port>/generateJWT` works the same way.)

## 3. View it in action
- Create a web in-app message in Iterable.
- Go to a website matching the `matches` array (e.g. `https://fiterable.iterabledemo.com/`).
- Send an in-app test message to the email address you configured.
- Refresh the web page and you should see the in-app message.

If nothing appears, open the page's DevTools console. The extension logs a warning for missing settings and an error if the SDK or JWT request fails.
