const $ = (id) => document.getElementById(id);

const FIELDS = ['apiKey', 'email', 'packageName', 'displayMode', 'jwtMode', 'jwt', 'jwtEndpoint'];

function showStatus(message, isError) {
  const el = $('status');
  el.textContent = message;
  el.className = isError ? 'err' : 'ok';
}

function updateJwtVisibility() {
  const endpointMode = $('jwtMode').value === 'endpoint';
  $('pastedGroup').classList.toggle('hidden', endpointMode);
  $('endpointGroup').classList.toggle('hidden', !endpointMode);
}

chrome.storage.local.get(['config'], ({ config }) => {
  if (config) {
    FIELDS.forEach((f) => {
      if (config[f] !== undefined) $(f).value = config[f];
    });
  }
  updateJwtVisibility();
});

$('jwtMode').addEventListener('change', updateJwtVisibility);

$('form').addEventListener('submit', async (event) => {
  event.preventDefault();

  const config = {};
  FIELDS.forEach((f) => {
    config[f] = $(f).value.trim();
  });

  if (config.jwtMode === 'pasted' && !config.jwt) {
    return showStatus('Paste a JWT, or switch to "My JWT endpoint".', true);
  }
  if (config.jwtMode === 'endpoint') {
    let url;
    try {
      url = new URL(config.jwtEndpoint);
    } catch (e) {
      return showStatus('Enter a valid JWT endpoint URL.', true);
    }
    // Must be requested directly from the click handler (user gesture).
    // Match patterns ignore ports, so only protocol + hostname are used.
    const origin = `${url.protocol}//${url.hostname}/*`;
    const granted = await chrome.permissions.request({ origins: [origin] });
    if (!granted) {
      return showStatus(`Permission to contact ${url.hostname} was denied, so the JWT endpoint can't be used.`, true);
    }
  }

  await chrome.storage.local.set({ config });
  showStatus('Saved. Refresh the target web page to apply.', false);
});
