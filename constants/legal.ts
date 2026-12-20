/**
 * Draft legal text shown in the app. Review it (ideally with a lawyer) and
 * fill in CONTACT_EMAIL before launch. Host the same text at a public URL for
 * App Store Connect and Google Play.
 */
export const CONTACT_EMAIL = 'hello@example.com'; // TODO: replace before launch
export const LEGAL_UPDATED = 'December 19, 2026';

export interface LegalSection {
  heading: string;
  body: string;
}

export interface LegalDoc {
  title: string;
  sections: LegalSection[];
}

export const PRIVACY_POLICY: LegalDoc = {
  title: 'Privacy Policy',
  sections: [
    {
      heading: 'What Style is',
      body: 'Style helps you discover clothing from independent and emerging brands. This policy explains what we collect, why, and the choices you have.',
    },
    {
      heading: 'What we collect',
      body: 'Account details: your email address, and if you sign in with Apple or Google, the basic profile details they share. Profile details you add: username, name, phone number and profile photo. Your activity in the app: products you view, save, hide or open in a shop, your collections, and what you search for.',
    },
    {
      heading: 'How we use it',
      body: 'To run your account, to personalize the products we show you, and to improve recommendations. We do not sell your personal information and we do not show third-party ads.',
    },
    {
      heading: 'What brands see',
      body: 'Brands on Style may receive aggregated numbers, such as how many times their products were viewed, saved or clicked. These reports never include your name, email or other details that identify you. Links to shops include a tag showing the visit came from Style.',
    },
    {
      heading: 'Services we use',
      body: 'We store data with Supabase (database, sign-in and file storage). Search text is turned into a search embedding by a model hosted on Hugging Face. When you open a product, you go to the brand’s own store, which has its own privacy policy.',
    },
    {
      heading: 'Deleting your data',
      body: 'You can delete your account at any time in Settings → Delete account. This permanently removes your profile, photo, saved items, collections and taste profile. Anonymous activity records with no link to you may be kept for aggregated statistics.',
    },
    {
      heading: 'Children',
      body: 'Style is not intended for children under 13, and we do not knowingly collect their data.',
    },
    {
      heading: 'Contact',
      body: `Questions about privacy: ${CONTACT_EMAIL}`,
    },
  ],
};

export const TERMS_OF_SERVICE: LegalDoc = {
  title: 'Terms of Service',
  sections: [
    {
      heading: 'Using Style',
      body: 'By creating an account or using Style you agree to these terms. You must be at least 13 years old. Keep your sign-in details secure; you are responsible for activity on your account.',
    },
    {
      heading: 'Products and purchases',
      body: 'Style shows products from independent brands. Purchases happen on each brand’s own website, under that brand’s terms. Style is not the seller and is not responsible for orders, shipping, returns or product quality. Prices and availability can change; the brand’s site is always the source of truth.',
    },
    {
      heading: 'Acceptable use',
      body: 'Do not misuse the service: no scraping, reverse engineering, attempts to access other accounts, or uploading unlawful or offensive content as a profile photo.',
    },
    {
      heading: 'Content',
      body: 'Product images and descriptions belong to their brands. Style’s own design and software belong to Style.',
    },
    {
      heading: 'Ending your account',
      body: 'You can delete your account at any time in Settings. We may suspend accounts that break these terms.',
    },
    {
      heading: 'No warranty',
      body: 'Style is provided “as is”. To the extent the law allows, we are not liable for indirect or consequential losses from using the app.',
    },
    {
      heading: 'Changes',
      body: 'We may update these terms. If changes are significant, we will let you know in the app.',
    },
    {
      heading: 'Contact',
      body: `Questions: ${CONTACT_EMAIL}`,
    },
  ],
};
