# iterable-websdk-inapp-chrome-extension
Display in-app/in-browser messages using a Chrome Extension via the Iterable Web SDK.

## Setup
1. In the `matches` array in `manifest.json`, enter the website URL where the in-app message should be displayed (default: `*://*.amazon.com/*`).
2. In `content/rakuten.js`, update the constants at the top: `API_KEY`, `DEMO_JWT` (an encoded JWT, e.g. from jwt.io), `USER_EMAIL`, and `PACKAGE_NAME`. Don't commit real values.
3. Install dependencies and build the content script bundle (`dist/` is gitignored, so this is required after every fresh clone or edit):
   ```
   npm install
   npm run build
   ```
   Use `npm run watch` to rebuild automatically while editing.
4. Go to `chrome://extensions/`, enable Developer mode, click "Load unpacked", and select this folder (`iterable-websdk-inapp-chrome-extension`). After rebuilding, click the extension's reload button.

## To view in action
- Create an in-app message in Iterable.
- Go to a website matching the `matches` array (e.g. `https://www.amazon.com/`).
- Send an in-app test message to the email address set in `USER_EMAIL`.
- Refresh the web page and you should see the in-app message.
