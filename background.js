// Fetches a JWT from the customer's own JWT endpoint.
// This runs in the service worker (not the content script) so the request isn't
// subject to the host page's CORS rules. The endpoint's origin is granted at
// runtime from the options page (see optional_host_permissions in manifest.json).
//
// Expected endpoint contract:
//   GET <jwtEndpoint>?email=<email>
//   -> 200 with JSON { "token": "<jwt>" }  (a plain-text JWT body is also accepted)

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type !== 'getJWT') return;

  fetchJWT(request.endpoint, request.email)
    .then((token) => sendResponse({ token }))
    .catch((error) => {
      console.error('Error getting JWT:', error);
      sendResponse({ error: error.message });
    });

  return true; // keep the message channel open for the async response
});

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
