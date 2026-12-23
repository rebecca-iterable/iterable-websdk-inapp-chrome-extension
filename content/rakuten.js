import { initialize, getInAppMessages } from '@iterable/web-sdk';

// Replace these placeholders before building. Do not commit real values.
const API_KEY = '[api_key]';
const DEMO_JWT = '[jwt_token]'; // Encoded JWT string (e.g. generated at jwt.io)
const USER_EMAIL = '[email]';
const PACKAGE_NAME = 'com.rebecca.webinapptest';

(async () => {
  try {
    // Called by the SDK whenever it needs a JWT for the given email.
    const generateJWT = async ({ email }) => {
      console.log('Using hardcoded demo token for email:', email);
      return DEMO_JWT;
    };

    const { setEmail } = initialize(API_KEY, generateJWT);

    const { request } = getInAppMessages(
      {
        count: 20,
        displayInterval: 1000,
        packageName: PACKAGE_NAME,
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

    await setEmail(USER_EMAIL);
    await request();
    console.log('Successfully set email and requested messages.');
  } catch (error) {
    console.error('An error occurred during SDK setup:', error);
  }
})();
