# Legal texts

## Live now (in the app)

The texts users see are in `src/pages/Legal.tsx` (German, in both app languages):

- `/impressum`: imprint (§ 5 DDG) and data sources and licences
- `/datenschutz`: privacy policy (GDPR), including the cookies and device-storage section
- `/nutzung`: terms of use

The operator's name, address, email and data region come from environment variables
(`VITE_OPERATOR_*`, `VITE_DATA_REGION`; see `src/lib/operator.ts`), so the address is not in git.
Set them in `.env.local` and in Netlify.

When the terms or privacy policy change materially, raise `LEGAL_VERSION` in `src/lib/operator.ts`.
Every player then accepts the new version once when they next open the app.

### Cookies

The web app sets no cookies and uses no ads, tracking or analytics. Everything it stores on the
device is strictly necessary (§ 25 Abs. 2 Nr. 2 TDDDG), so **no cookie banner is needed**. Section 7
of the privacy policy lists what is stored. If ads, analytics or other third-party scripts are added
later, a consent banner becomes mandatory *before* they load.

## For later: iOS app with ads and/or a subscription

`ios-ads-subscription-draft.md` has ready-to-adapt texts and a launch checklist.
**It is a draft, not legal advice.** Have it checked by a legal-text service or a lawyer before use.
