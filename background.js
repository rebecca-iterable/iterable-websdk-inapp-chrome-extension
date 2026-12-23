// Service worker. Two jobs:
//
// 1. getJWT: fetch a JWT from the customer's own JWT endpoint.
//    Runs here (not in the content script) so the request isn't subject to the host
//    page's CORS rules. The endpoint's origin is granted at runtime from the options
//    page (see optional_host_permissions in manifest.json).
//    Endpoint contract:
//      GET <jwtEndpoint>?email=<email>
//      -> 200 with JSON { "token": "<jwt>" }  (a plain-text JWT body is also accepted)
//
// 2. setMessages: when "Toolbar popup" display mode is on, the content script sends the
//    in-app messages it fetched. They are stored per tab (chrome.storage.session) so the
//    popup can show them, and the toolbar icon gets a badge with the message count.

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'getJWT') {
    fetchJWT(request.endpoint, request.email)
      .then((token) => sendResponse({ token }))
      .catch((error) => {
        console.error('Error getting JWT:', error);
        sendResponse({ error: error.message });
      });
    return true; // keep the message channel open for the async response
  }

  if (request.type === 'setMessages') {
    const tabId = sender.tab && sender.tab.id;
    if (tabId === undefined) return;

    storeMessages(tabId, sender.url, request.messages || [])
      .then(() => sendResponse({ ok: true }))
      .catch((error) => {
        console.error('Error storing messages:', error);
        sendResponse({ error: error.message });
      });
    return true;
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.session.remove(`msgs:${tabId}`);
});

// When a tab starts loading a new page, drop its old messages and badge. The content script
// sends fresh ones once the new page has loaded (only on sites matched in manifest.json).
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') {
    chrome.storage.session.remove(`msgs:${tabId}`);
    chrome.action.setBadgeText({ tabId, text: '' });
  }
});

async function storeMessages(tabId, senderUrl, messages) {
  const origin = new URL(senderUrl).origin;
  await chrome.storage.session.set({ [`msgs:${tabId}`]: { origin, messages } });
  await updateBadge(tabId, messages.length);
}

async function updateBadge(tabId, count) {
  await chrome.action.setBadgeText({ tabId, text: count > 0 ? String(count) : '' });
  if (count > 0) {
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#6c3bd1' });
  }
}

async function fetchJWT(endpoint, email) {
  if (!endpoint) throw new Error('No JWT endpoint configured');

  const url = new URL(endpoint);
  url.searchParams.set('email', email);

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`JWT endpoint returned HTTP ${response.status}`);
  }

  const text = await response.text();
  try {
    const data = JSON.parse(text);
    const token = data.token || data.jwt;
    if (!token) throw new Error('JWT endpoint response had no "token" field');
    return token;
  } catch (e) {
    if (e instanceof SyntaxError) return text.trim(); // plain-text token
    throw e;
  }
}
