import { initialize, getInAppMessages, trackInAppConsume } from '@iterable/web-sdk';

// Settings are entered on the extension's Options page and stored in chrome.storage.local.
const loadConfig = () =>
  new Promise((resolve) => {
    chrome.storage.local.get(['config'], ({ config }) => resolve(config));
  });

const fetchJWTFromEndpoint = (endpoint, email) =>
  new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type: 'getJWT', endpoint, email }, (response) => {
      if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
      if (!response || response.error) return reject(new Error((response && response.error) || 'No response'));
      resolve(response.token);
    });
  });

// Hand the messages to the background worker so the toolbar popup can show them.
const sendMessagesToPopup = (messages) =>
  new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type: 'setMessages', messages }, (response) => {
      if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
      if (response && response.error) return reject(new Error(response.error));
      resolve();
    });
  });

// Same rules the SDK applies before painting a message on the page, except that messages
// without HTML are kept if they carry a JSON payload (so the popup can render them itself).
// Sorted by priority, then creation time, like the SDK.
const prepareMessagesForPopup = (messages = []) =>
  messages
    .filter((m) => !m.read && (m.trigger && m.trigger.type) !== 'never')
    .filter((m) => (m.content && m.content.html) || m.customPayload || (m.content && m.content.payload))
    .sort((a, b) => (a.priorityLevel - b.priorityLevel) || (a.createdAt - b.createdAt))
    .map((m) => ({
      messageId: m.messageId,
      html: (m.content && m.content.html) || '',
      payload: m.customPayload || (m.content && m.content.payload) || {}
    }));

(async () => {
  try {
    const config = await loadConfig();
    const missing = ['apiKey', 'email', 'packageName'].filter((k) => !config || !config[k]);
    if (missing.length) {
      console.warn(
        `Iterable in-app demo: missing settings (${missing.join(', ')}). ` +
          'Open the extension Options page to configure it.'
      );
      return;
    }

    // 'popup' (default): messages are fetched but not painted; they are shown in the toolbar popup.
    // 'page': the SDK paints messages on the page as an overlay.
    const showInPopup = config.displayMode !== 'page';

    // Called by the SDK whenever it needs a JWT for the given email.
    const generateJWT = async ({ email }) => {
      if (config.jwtMode === 'endpoint') {
        return fetchJWTFromEndpoint(config.jwtEndpoint, email);
      }
      return config.jwt;
    };

    const { setEmail } = initialize(config.apiKey, generateJWT);

    const { request } = getInAppMessages(
      {
        count: 20,
        displayInterval: 1000,
        packageName: config.packageName,
        onOpenScreenReaderMessage: 'In-app message loaded.',
        onOpenNodeToTakeFocus: 'input',
        rightOffset: '20px',
        topOffset: '20px',
        bottomOffset: '20px',
        handleLinks: 'external-new-tab',
        closeButton: {
          color: 'black',
          size: '16px',
          topOffset: '20px'
        }
      },
      { display: showInPopup ? 'deferred' : 'immediate' }
    );

    await setEmail(config.email);

    // The popup's Dismiss button asks us to consume a message, which removes it from the
    // user's in-app queue in Iterable so it isn't returned again.
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type !== 'consumeMessage') return;
      trackInAppConsume({
        messageId: message.messageId,
        deviceInfo: { appPackageName: config.packageName }
      })
        .then(() => sendResponse({ ok: true }))
        .catch((error) => {
          console.error('Could not consume in-app message:', error);
          sendResponse({ error: error.message });
        });
      return true; // async response
    });

    const response = await request();

    // Always update the popup's data so stale messages/badges from a previous mode are cleared.
    const popupMessages = showInPopup
      ? prepareMessagesForPopup(response && response.data && response.data.inAppMessages)
      : [];
    await sendMessagesToPopup(popupMessages);

    console.log(
      showInPopup
        ? `Successfully requested messages. ${popupMessages.length} available in the toolbar popup.`
        : 'Successfully set email and requested messages.'
    );
  } catch (error) {
    console.error('An error occurred during SDK setup:', error);
  }
})();
