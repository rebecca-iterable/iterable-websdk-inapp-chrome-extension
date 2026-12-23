import { initialize, getInAppMessages } from '@iterable/web-sdk';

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
      { display: 'immediate' }
    );

    await setEmail(config.email);
    await request();
    console.log('Successfully set email and requested messages.');
  } catch (error) {
    console.error('An error occurred during SDK setup:', error);
  }
})();
