# iterable-websdk-inapp-chrome-extension
Display in-app/in-browser messages using a Chrome Extension via the Iterable Web SDK.

No code edits are needed to configure it. API key, email, package name and JWT are entered on the extension's **Options page** and stored in the browser (`chrome.storage.local`).

## 1. Build and load the extension
1. In the `matches` array in `manifest.json`, enter the website URL where the in-app message should be displayed (default: `*://*.amazon.com/*`).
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
| JWT source | Either a pasted JWT (demo) or your own JWT endpoint (customer setup). See below. |

### Option A: Demo (pasted JWT) - for SAs showing it quickly
1. Generate a JWT for the user's email, signed with the Iterable JWT secret (e.g. at [jwt.io](https://jwt.io), using the claims Iterable expects: `email` and an expiry).
2. In Options, choose **Paste a JWT (quick demo)** and paste the token.
3. Because the JWT expires, paste a fresh one if messages stop appearing.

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
- Go to a website matching the `matches` array (e.g. `https://www.amazon.com/`).
- Send an in-app test message to the email address you configured.
- Refresh the web page and you should see the in-app message.

If nothing appears, open the page's DevTools console. The extension logs a warning for missing settings and an error if the SDK or JWT request fails.
