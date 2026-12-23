// Toolbar popup: shows the in-app messages the content script fetched for the active tab
// (only when Display mode is "Toolbar popup" in Options).

const container = document.getElementById('messages');
const siteEl = document.getElementById('site');

document.getElementById('settings').addEventListener('click', () => chrome.runtime.openOptionsPage());

function showEmpty(text) {
  container.textContent = '';
  const div = document.createElement('div');
  div.className = 'empty';
  div.textContent = text;
  container.appendChild(div);
}

async function getActiveTabId() {
  // ?tabId=<id> lets tests/automation point the popup at a specific tab.
  const override = new URLSearchParams(location.search).get('tabId');
  if (override) return Number(override);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab && tab.id;
}

function openLink(url) {
  if (/^https?:\/\//i.test(url)) chrome.tabs.create({ url });
}

function setBadge(tabId, count) {
  chrome.action.setBadgeText({ tabId, text: count > 0 ? String(count) : '' });
}

// Renders an HTML in-app message in a script-less iframe. Clicks are handled here,
// so links open in a new tab and iterable://dismiss closes the message.
function renderHtmlMessage(message, onDismiss, zoom, onReady) {
  const iframe = document.createElement('iframe');
  // No allow-scripts: message HTML can't run scripts. allow-same-origin lets us size the frame
  // and handle clicks from this page.
  iframe.setAttribute('sandbox', 'allow-same-origin');
  iframe.srcdoc = message.html;
  iframe.addEventListener('load', () => {
    const doc = iframe.contentDocument;
    if (!doc) return;
    // The frame is cropped to the message's height, which would cut off a card's drop shadow
    // and leave a hard gray edge. The popup already frames each message, so drop it.
    const style = doc.createElement('style');
    // zoom scales the whole message down so more of it fits in the popup.
    style.textContent = `html { zoom: ${zoom}; } body > * { box-shadow: none !important; }`;
    doc.head.appendChild(style);
    iframe.style.height = `${doc.documentElement.scrollHeight}px`;
    doc.addEventListener('click', (event) => {
      const anchor = event.target.closest && event.target.closest('a[href]');
      if (!anchor) return;
      event.preventDefault();
      const href = anchor.getAttribute('href') || '';
      if (href.startsWith('iterable://dismiss')) return onDismiss();
      openLink(href);
    });
    if (onReady) onReady();
  });
  return iframe;
}

// Side-by-side messages: make every HTML message the same height as the tallest one. The shorter
// message's card is stretched (not just its frame), so it doesn't end early with empty space below.
function equalizeHeights(iframes, zoom) {
  const docs = iframes.filter((f) => f.contentDocument && f.contentDocument.body);
  if (docs.length < 2) return;
  const measure = (f) => f.contentDocument.documentElement.scrollHeight;
  const target = Math.max(...docs.map(measure));
  docs.forEach((f) => {
    const card = f.contentDocument.body.firstElementChild;
    if (card) {
      // zoom makes the frame's pixels and the card's CSS pixels differ, so nudge until they match.
      let minHeight = card.offsetHeight;
      for (let i = 0; i < 3 && measure(f) < target; i++) {
        minHeight += (target - measure(f)) / zoom;
        card.style.minHeight = `${minHeight}px`;
      }
    }
    f.style.height = `${target}px`;
  });
}

// Renders a JSON-only message (no HTML) as a simple card, using common payload fields:
// heading, message, btn, signuplink / website, backgroundColor.
function renderJsonMessage(message) {
  const p = message.payload || {};
  const card = document.createElement('div');
  card.className = 'json-card';
  const color = typeof p.backgroundColor === 'string' ? p.backgroundColor : '';
  card.style.background = color && CSS.supports('color', color) ? color : '#6c3bd1';

  if (p.heading) {
    const h = document.createElement('h2');
    h.textContent = p.heading;
    card.appendChild(h);
  }
  if (p.message) {
    const text = document.createElement('p');
    text.textContent = p.message;
    card.appendChild(text);
  }
  const url = p.signuplink || p.website;
  if (p.btn && url) {
    const a = document.createElement('a');
    a.href = url;
    a.textContent = p.btn;
    a.addEventListener('click', (event) => {
      event.preventDefault();
      openLink(url);
    });
    card.appendChild(a);
  }
  return card;
}

// Layout: one message uses a single, slightly reduced column. Two or more are shown side by side
// (scaled down) so most of them are visible at once without scrolling.
const LAYOUTS = {
  single: { cols: 1, width: 400, zoom: 0.9 },
  multi: { cols: 2, width: 660, zoom: 0.75 }
};

function render(tabId, origin, messages) {
  container.textContent = '';
  const layout = messages.length > 1 ? LAYOUTS.multi : LAYOUTS.single;
  container.style.setProperty('--cols', layout.cols);
  document.body.style.width = `${layout.width}px`;
  if (!messages.length) {
    return showEmpty('No messages for this page. Send a test in-app message to your user, then refresh the page.');
  }

  const frames = [];
  let framesLoaded = 0;
  const htmlCount = messages.filter((m) => m.html).length;
  const onFrameReady = () => {
    framesLoaded += 1;
    if (framesLoaded === htmlCount && layout.cols > 1) equalizeHeights(frames, layout.zoom);
  };

  messages.forEach((message) => {
    const wrapper = document.createElement('div');
    wrapper.className = message.html ? 'message html-msg' : 'message';

    // Hide locally; the message comes back on the next page refresh.
    const hide = () => {
      const remaining = messages.filter((m) => m.messageId !== message.messageId);
      chrome.storage.session.set({ [`msgs:${tabId}`]: { origin, messages: remaining } });
      setBadge(tabId, remaining.length);
      render(tabId, origin, remaining);
    };

    if (message.html) {
      const frame = renderHtmlMessage(message, hide, layout.zoom, onFrameReady);
      frames.push(frame);
      wrapper.appendChild(frame);
    } else {
      wrapper.appendChild(renderJsonMessage(message));
    }

    const row = document.createElement('div');
    row.className = 'dismiss-row';
    const button = document.createElement('button');
    button.className = 'dismiss';
    button.type = 'button';
    button.textContent = 'Dismiss';
    // Consume in Iterable (via the SDK in the page's content script), then hide.
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        const result = await chrome.tabs.sendMessage(tabId, { type: 'consumeMessage', messageId: message.messageId });
        if (!result || !result.ok) throw new Error((result && result.error) || 'No response');
        hide();
      } catch (error) {
        console.error('Dismiss failed:', error);
        button.disabled = false;
        button.textContent = "Couldn't dismiss. Refresh the page and try again.";
      }
    });
    row.appendChild(button);
    wrapper.appendChild(row);

    container.appendChild(wrapper);
  });
}

(async () => {
  const { config } = await chrome.storage.local.get(['config']);
  if (!config || !config.apiKey) {
    return showEmpty('Not configured yet. Click Settings to enter your API key, email, package name and JWT.');
  }
  if (config.displayMode === 'page') {
    return showEmpty('Display mode is set to "On the page", so messages appear on the website. Click Settings and choose "Toolbar popup" to see them here.');
  }

  const tabId = await getActiveTabId();
  if (tabId === undefined) return showEmpty('Open a website that matches the extension, then click this icon.');

  const key = `msgs:${tabId}`;
  const stored = (await chrome.storage.session.get([key]))[key];
  if (!stored) {
    return showEmpty('No messages for this page. Open a site that matches the extension, send a test in-app message to your user, then refresh the page.');
  }
  siteEl.textContent = new URL(stored.origin).hostname;
  render(tabId, stored.origin, stored.messages);
})();
