# DRAFT: legal texts for the iOS app with ads and a premium subscription

> **Not legal advice.** These are drafts so the work does not start from zero.
> Before publishing, have them checked by a legal-text service (for example IT-Recht Kanzlei,
> eRecht24 Premium or Händlerbund) or a lawyer. Wording in [brackets] must be filled in or decided.
> Check the facts against how the app is actually built at that time.

---

## 0. Checklist before launch

**Business and Apple**
- [ ] Register a business (Gewerbeanmeldung) at the local Gewerbeamt once the app earns money (ads or subscription).
- [ ] Taxes: decide on the small-business rule (Kleinunternehmerregelung, § 19 UStG) with the Finanzamt. Apple acts as the seller ("commissionaire") for App Store sales and pays the VAT on them.
- [ ] Apple Developer Program (99 €/year). Sign the "Paid Apps" agreement and add bank and tax details.
- [ ] EU trader status (Digital Services Act): as a trader, Apple shows **name, address, phone and email publicly** in the EU App Store. Consider a business address or virtual office.
- [ ] Apple Small Business Program (15 % commission instead of 30 %): apply.

**App content**
- [ ] Age rating 16+ (or 17+) in App Store Connect. No ads aimed at children; tag ad requests as "not child-directed".
- [ ] In-app account deletion (exists), reporting and blocking (exist), and a contact address in the app (imprint).
- [ ] Do **not** bundle the GPL Ding dictionary (`public/dict`) in the app binary. Keep loading it from the web server.
- [ ] Attribution for Wiktionary, Tatoeba, FrequencyWords and Ding stays visible (imprint).
- [ ] AI word suggestion: switch to a cheaper model or limit it for free users (cost), and keep the privacy section.

**Ads (Google AdMob)**
- [ ] Use Google's consent tool (UMP SDK) with an IAB TCF v2.2 message for the EEA/UK. Show it **before** any ad request.
- [ ] Use Apple's App Tracking Transparency (ATT) prompt. Without "Allow", request only non-personalised ads.
- [ ] Add `NSUserTrackingUsageDescription` to Info.plist (text below).
- [ ] Add a privacy manifest (`PrivacyInfo.xcprivacy`); the AdMob SDK ships its own.
- [ ] Settings: add a "Privacy settings for ads" entry that reopens the consent form.
- [ ] Fill in App Store privacy labels (mapping in section 6).

**Subscription**
- [ ] Use Apple in-app purchases only (StoreKit / RevenueCat). No links to cheaper outside payment for iOS users unless Apple's rules allow it at that time.
- [ ] The paywall must show price, period, auto-renewal and links to the terms and privacy policy, plus a "Restore purchases" button.
- [ ] Add the subscription terms (section 3) to the terms of use.

**After launch**
- [ ] Raise `LEGAL_VERSION` when the texts change.
- [ ] Update the imprint: remove "ohne Werbung" and add a VAT ID if you have one.

---

## 1. Imprint (Impressum): changes

Replace "Wortduell ist ein privates, kostenloses Lernspiel ohne Werbung." with:

> Wortduell ist ein kostenloses Lernspiel. Es wird durch Werbung und ein optionales Premium-Abo finanziert.

Add, if available:

> Umsatzsteuer-Identifikationsnummer gemäß § 27a UStG: [DE…]
> [If Kleinunternehmer: no VAT ID needed; leave this line out.]

Platform for online dispute resolution: the EU ODR platform was shut down in July 2025, so do **not**
link it. Optionally add:

> Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.

---

## 2. Privacy policy (Datenschutzerklärung): new sections

### 2.1 App Store and Apple

> **Apple App Store.** Wenn du Wortduell aus dem App Store lädst, verarbeitet Apple (Apple Distribution
> International Ltd., Irland) Daten zum Download und zu Käufen in eigener Verantwortung. Es gilt die
> Datenschutzrichtlinie von Apple. Wir erhalten von Apple nur zusammengefasste Statistiken ohne Personenbezug
> und, wenn du ein Abo abschließt, eine anonyme Kennung des Kaufs.

### 2.2 Push notifications on iOS

> **Mitteilungen.** Wenn du Mitteilungen erlaubst, erhält dein Gerät von Apple (Apple Push Notification
> Service) eine Kennung, die wir bei Supabase speichern, um dir Mitteilungen zu senden (zum Beispiel über eine
> Herausforderung). Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Du kannst sie in den
> iOS-Einstellungen jederzeit widerrufen. Die Kennung löschen wir mit deinem Konto.

### 2.3 Ads (Google AdMob)

> **Werbung.** In der kostenlosen Version zeigen wir Werbung über Google AdMob (Google Ireland Limited,
> Gordon House, Barrow Street, Dublin 4, Irland). Dabei verarbeitet Google Geräte- und Nutzungsdaten, zum Beispiel
> IP-Adresse, Werbe-ID (IDFA, nur mit deiner Erlaubnis), Gerätetyp, Betriebssystem, ungefähren Standort aus der
> IP-Adresse sowie Informationen darüber, welche Anzeigen angezeigt und angetippt wurden. Eine Übermittlung an
> Google LLC in den USA ist möglich; Google ist nach dem EU-US Data Privacy Framework zertifiziert.
>
> **Personalisierte Werbung** zeigen wir nur, wenn du im Einwilligungsdialog zustimmst (Art. 6 Abs. 1 lit. a
> DSGVO, § 25 Abs. 1 TDDDG) und unter iOS das Tracking erlaubst. Ohne Zustimmung zeigen wir nicht personalisierte
> Werbung. Dafür nutzt Google Daten nur, soweit es für die Auslieferung, Begrenzung der Häufigkeit, Abrechnung
> und Betrugsvermeidung erforderlich ist (Art. 6 Abs. 1 lit. f DSGVO; Interesse: Finanzierung des kostenlosen
> Angebots). Speicher- und Lesezugriffe auf dem Gerät erfolgen dabei mit deiner Einwilligung oder, soweit
> unbedingt erforderlich, nach § 25 Abs. 2 TDDDG.
>
> Deine Einwilligung kannst du jederzeit unter Einstellungen → Datenschutz → „Werbe-Einstellungen“ ändern oder
> widerrufen; das Tracking unter iOS-Einstellungen → Datenschutz & Sicherheit → Tracking.
> Mehr: https://policies.google.com/technologies/ads und https://policies.google.com/privacy
>
> Mit dem Premium-Abo siehst du keine Werbung; dann wird das Werbe-SDK nicht für Anzeigen genutzt.

### 2.4 Subscription

> **Premium-Abo.** Abschluss, Bezahlung, Verlängerung und Kündigung laufen über Apple. Wir erhalten von Apple
> keine Zahlungsdaten, sondern nur die Information, ob und bis wann dein Abo aktiv ist, mit einer anonymen
> Transaktionskennung. Diese speichern wir zu deinem Konto, um Premium freizuschalten (Art. 6 Abs. 1 lit. b DSGVO),
> und bewahren Kaufbelege so lange auf, wie es das Steuer- und Handelsrecht verlangt (bis zu 10 Jahre,
> Art. 6 Abs. 1 lit. c DSGVO).
> [If RevenueCat is used: add RevenueCat, Inc., USA as a processor, with DPA and DPF certification.]

### 2.5 Changes to existing sections

- Section 3 (purposes): add ads (consent / legitimate interest as above) and subscription (contract).
- Section 5 (providers): add Apple, Google (AdMob) and RevenueCat if used.
- Section 7 (cookies and storage): add "Im kostenlosen iOS-App nutzt das Werbe-SDK von Google Speicher auf deinem
  Gerät (zum Beispiel für die Einwilligung und die Häufigkeit von Anzeigen). Wir fragen dich vorher um
  Einwilligung, soweit diese nötig ist." Remove "keine Werbung, kein Tracking" for the iOS app. The web
  version can stay ad-free.
- Section 10 (minimum age): keep 16+.

---

## 3. Terms of use (Nutzungsbedingungen): new section "Premium-Abo"

> **Premium-Abo**
>
> 1. Wortduell ist kostenlos. Mit dem Premium-Abo erhältst du zusätzlich: [keine Werbung, unbegrenzte
>    KI-Beispielsätze, …]. Der Umfang kann sich ändern; wesentliche Funktionen werden während einer bezahlten
>    Laufzeit nicht ohne Ersatz entfernt.
> 2. **Preis und Laufzeit:** [1,99 €] pro Monat oder [14,99 €] pro Jahr, inkl. Umsatzsteuer. Das Abo verlängert
>    sich automatisch um dieselbe Laufzeit, wenn du es nicht spätestens 24 Stunden vor Ende der Laufzeit kündigst.
> 3. **Vertragspartner für die Zahlung** ist Apple. Bezahlung, Verlängerung, Kündigung und Erstattungen laufen
>    über deine Apple-ID (iOS-Einstellungen → [dein Name] → Abonnements). Es gelten zusätzlich die
>    Bedingungen von Apple.
> 4. **Kündigung:** jederzeit zum Ende der laufenden Abrechnungsperiode, über die Apple-Abo-Einstellungen.
>    Das Löschen der App oder deines Kontos beendet das Abo nicht automatisch.
> 5. **Preisänderungen** teilt Apple dir vorher mit; bei einer Erhöhung musst du je nach Vorgaben von Apple
>    zustimmen, sonst endet das Abo.
> 6. **Widerrufsrecht:** Als Verbraucher hast du grundsätzlich ein 14-tägiges Widerrufsrecht. Es erlischt bei
>    digitalen Inhalten, wenn wir mit der Leistung begonnen haben, nachdem du ausdrücklich zugestimmt und bestätigt
>    hast, dass du dein Widerrufsrecht damit verlierst (§ 356 Abs. 5 BGB). [Check how Apple's purchase dialog
>    handles this; Apple's own refund process applies in addition.]
> 7. Premium hat keinen Einfluss auf Duelle, Ranglisten oder die Neujahrs-Challenge; dort zählen nur Antworten.

---

## 4. Texts in the app

**Info.plist, `NSUserTrackingUsageDescription` (ATT prompt):**

> EN: "Your data is used to show you ads that are more relevant. This keeps Wortduell free."
> DE: "Damit können wir dir passendere Werbung zeigen. So bleibt Wortduell kostenlos."

**Info.plist, `NSMicrophoneUsageDescription`:**

> EN: "The microphone is used for speaking practice, so you can check your pronunciation."
> DE: "Das Mikrofon wird für die Sprechübung genutzt, damit du deine Aussprache prüfen kannst."

**Info.plist, `NSSpeechRecognitionUsageDescription`:**

> EN: "Speech recognition checks what you said in the speaking practice."
> DE: "Die Spracherkennung prüft in der Sprechübung, was du gesagt hast."

**Paywall small print (required by Apple):**

> DE: "[1,99 €] pro Monat, verlängert sich automatisch, jederzeit in den Apple-Abo-Einstellungen kündbar.
> Mit dem Kauf akzeptierst du die Nutzungsbedingungen. Datenschutz." [links] + "Käufe wiederherstellen"
>
> EN: "[€1.99] per month, renews automatically, cancel any time in your Apple subscription settings.
> By subscribing you accept the Terms of Use. Privacy Policy." [links] + "Restore purchases"

**Rewarded ad button:** "Werbung ansehen und Serienschutz erhalten" / "Watch an ad to get a streak freeze"
(always optional, never the only way to keep a streak).

---

## 5. Consent dialog (Google UMP)

Configure in AdMob → Privacy & messaging → GDPR message:
- Languages: German and English.
- Show "Do not consent" on the first layer (required in the EU, and the German authorities insist on it).
- Link to the privacy policy (`/datenschutz`).
- Partners: Google plus only the ad partners you actually use.

---

## 6. App Store privacy labels (App Store Connect)

| Data type | Collected | Linked to the user | Used for tracking | Purpose |
|---|---|---|---|---|
| Email address, name | yes | yes | no | App functionality |
| User ID | yes | yes | no | App functionality |
| Other user content (words, notes, messages) | yes | yes | no | App functionality |
| Gameplay content (scores, answers) | yes | yes | no | App functionality |
| Audio data | no (speech recognition on device, nothing stored) | – | – | – |
| Purchases | yes (with subscription) | yes | no | App functionality |
| Device ID (IDFA) | yes (with ads) | no | yes, only with ATT consent | Third-party advertising |
| Advertising data | yes (with ads) | no | yes, only with ATT consent | Third-party advertising |
| Coarse location (from IP, by AdMob) | yes (with ads) | no | yes, only with consent | Third-party advertising |
| Crash data | [only if a crash reporter is added] | | | |

Re-check against Google's "AdMob data disclosure" page at that time; it lists what the SDK collects.
