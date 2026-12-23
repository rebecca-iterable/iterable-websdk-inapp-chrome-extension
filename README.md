# iterable-websdk-inapp-chrome-extension
Display in-app/in-browser messages on any website using a Chrome Extension powered by the Iterable Web SDK.

No code edits are needed to configure it. API key, email, package name and JWT are entered on the extension's **Options page** and stored in the browser (`chrome.storage.local`).

**Contents**
- [Demo guide for SAs / SCs](#demo-guide-for-sas--scs)
- [Build and load the extension](#1-build-and-load-the-extension)
- [Settings](#2-settings)
- [Customer setup (own JWT endpoint)](#option-b-customer-setup-your-own-jwt-endpoint---recommended)
- [View it in action](#3-view-it-in-action)

---

## Demo guide for SAs / SCs

Use this to show a prospect or customer what Iterable web in-app messages look like on **their** site (or any site) without building anything on their side.

### What you need
- A project with a **JWT-enabled Web (JavaScript) API key**, and its **JWT secret**.
- A test user in the project (an email you can send to).
- The **package name** used for web in-app messages in that project.
- Chrome, Node.js and npm.

### One-time setup (about 5 minutes)
1. Clone this repo, then run `npm install && npm run build`.
2. In `manifest.json`, set `matches` to the site you want to demo on (e.g. `"*://*.customer.com/*"`; default is `iterable.com` and `www.iterable.com`).
3. Open `chrome://extensions/`, turn on **Developer mode**, click **Load unpacked**, and select this folder.
4. Open the extension's **Options** page and enter the API key, test user email, and package name.
5. Choose **Paste a JWT (quick demo)** and paste a JWT generated for the test user's email (see [Option A](#option-a-demo-pasted-jwt---for-sas-showing-it-quickly)).
6. Click **Save**.

> After changing `manifest.json` or rebuilding, click the reload button on the extension in `chrome://extensions/`. After changing Options, just refresh the demo page.

### Running the demo
1. In Iterable, create (or reuse) a **web in-app message**. Pick the layout and position you want to show (center, top-right, etc.).
2. Send it as a **test/proof** to the test user's email, or trigger it with a campaign targeting that user.
3. Open the target site in Chrome and refresh. The in-app message appears over the page.
4. Walk through the story: it is rendered by the Iterable Web SDK on the customer's own site, targeted to a known user, authenticated with a JWT.

### Suggested talking points
- The message is delivered via the **Iterable Web SDK**, so customers get the same behavior on their own site once they install the SDK.
- The user is identified by email, and requests are authenticated with a **JWT**. The JWT secret stays server-side in a real implementation (see [Customer setup](#option-b-customer-setup-your-own-jwt-endpoint---recommended)).
- The extension only injects the SDK into the page for the demo. Customers add the SDK to their own site instead, and the same in-app messages and campaigns apply.
- Link handling, close button and offsets are configured in `content/rakuten.js` (`getInAppMessages(...)`) and can be tweaked to match a customer's design.

### Troubleshooting
| Symptom | Check |
|---|---|
| Nothing appears | Refresh the page. Open DevTools console. The extension logs a warning for missing settings and an error if the SDK or JWT request fails. |
| Worked before, now stops | The pasted JWT probably expired. Generate and paste a new one in Options. |
| Console says settings are missing | Open Options and fill in API key, email and package name, then Save. |
| 401 / auth errors | JWT is for the wrong email, signed with the wrong secret, expired, or the API key isn't JWT-enabled. |
| Message already seen | In-app messages that were already shown/consumed may not show again. Send a new test message. |
| Extension not running on the site | The site doesn't match the `matches` pattern in `manifest.json`. Update it, rebuild/reload and refresh. |
| Code changes have no effect | Run `npm run build` again and reload the extension. |

### Before sharing with a customer
Don't send them your API key or JWT. Point them to [Customer setup](#option-b-customer-setup-your-own-jwt-endpoint---recommended) so they use their own key and JWT endpoint.

---

## 1. Build and load the extension
1. In the `matches` array in `manifest.json`, enter the website URL where the in-app message should be displayed (default: `*://iterable.com/*` and `*://www.iterable.com/*`). After changing it, reload the extension in `chrome://extensions/`.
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
| Display mode | **On the page** shows the message as an overlay on the website (the Web SDK paints it). **Toolbar popup** shows it when you click the extension icon (like a cash-back popup), with a badge on the icon when messages are available. See [Display modes](#display-modes). |
| JWT source | Either a pasted JWT (demo) or your own JWT endpoint (customer setup). See below. |

### Display modes
Choose in **Options > Display mode**, save, then refresh the website.

- **On the page (overlay):** the Iterable Web SDK paints the message on top of the site. Only HTML in-app messages are shown (the SDK skips messages with empty HTML).
- **Toolbar popup:** nothing is painted on the page. Instead, the extension icon shows a badge with the number of messages. Click the icon to see them in a popup, where each one has a **Dismiss** button.
  - HTML messages are shown as designed (links open in a new tab, `iterable://dismiss` closes the message).
  - **JSON-only** messages (no HTML, e.g. a custom-payload message with `heading`, `message`, `btn`, `signuplink`/`website`, `backgroundColor`) are shown as a simple card built from those fields.
  - Dismissing in the popup only hides the message locally. It does not mark it as read in Iterable, so it returns on the next page refresh. The popup also doesn't send open/click/close events back to Iterable.

### Option A: Demo (pasted JWT) - for SAs showing it quickly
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
- Go to a website matching the `matches` array (e.g. `https://www.iterable.com/`).
- Send an in-app test message to the email address you configured.
- Refresh the web page and you should see the in-app message.

If nothing appears, open the page's DevTools console. The extension logs a warning for missing settings and an error if the SDK or JWT request fails.
