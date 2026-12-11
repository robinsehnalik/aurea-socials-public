# Technical SEO & Bilingual Crawlability Report — Aurea Socials (`aurea-socials.com`)

This document details the technical SEO, structured data (Schema.org JSON-LD), international routing (`hreflang` & canonicalization), semantic HTML, and resource delivery optimizations implemented in the **Aurea Socials** rebuild prior to production deployment.

---

## 1. Executive Summary

Because Aurea Socials operates as a fully bilingual (`en` / `cs`) creative studio targeting both the Czech Republic and the broader European Union, its search visibility depends on unambiguous language signals, zero duplicate-URL dilution, clean HTML semantics, and machine-readable service entities:

1. **Structured Data (`Schema.org` JSON-LD):** Emits XSS-safe JSON-LD across all localized routes (`ProfessionalService`, `WebSite`, per-page `BreadcrumbList`, and a nested `Service` + `OfferCatalog` on the Services page).
2. **Bilingual Canonicalization & Single-Hop Routing:** Eliminates duplicate Czech diacritic URLs (`/cs/služby` → 308 `/cs/sluzby`), resolves unprefixed bare slugs in a single redirect hop via q-weighted `Accept-Language` negotiation, and exposes crawlable `<a hrefLang>` links in the language switcher.
3. **Metadata Consistency & Indexation Hygiene:** Centralizes canonicals, `hreflang` (`en`, `cs`, `x-default`), OpenGraph, Twitter Cards, and `googleBot` directives in `buildPageMetadata()`, while keeping `404` pages `noindex, nofollow` and preventing artificial daily `lastmod` churn in `sitemap.xml`.
4. **Semantic HTML & Asset Delivery:** Enforces a strict single-`<h1>` heading hierarchy per page, preloads self-hosted `.woff2` fonts, removes below-the-fold LCP priority contention, and applies `1-year immutable` cache headers to static fonts and images.

---

## 2. Structured Data (Schema.org JSON-LD)

- **Files:** `src/lib/seo.ts`, `src/components/JsonLd.tsx`, `src/app/[locale]/layout.tsx`, and all `[locale]/*/page.tsx` routes.
- **XSS-Safe Serialization:** `JsonLd.tsx` serializes payloads with `JSON.stringify(data).replace(/</g, '\\u003c')` so embedded JSON-LD cannot break out of `<script type="application/ld+json">`.
- **Emitted Schema Entities:**
  1. **`ProfessionalService` (`#organization`):** Injected globally in `src/app/[locale]/layout.tsx` with `name` (`Aurea Socials`), `legalName` (`Michaela Poučová`), `taxID` (`23715341`), registered Czech postal address (`Pardubická 641, 534 01 Holice, CZ`), `areaServed` (`Czech Republic`, `European Union`), bilingual `contactPoint` (`ahoj@aurea-socials.cz`, Czech & English), `founder`, `logo`, `image`, and `sameAs` social profiles (`Instagram`, `TikTok`).
  2. **`WebSite` (`#website`):** Linked to `#organization` via `publisher.@id` with localized `inLanguage` (`cs-CZ` / `en-US`).
  3. **`BreadcrumbList`:** Generated per subpage (`Home → About Us`, `Home → Services`, `Home → Contact`, `Home → Consultation`, `Home → Quiz`, `Home → Privacy Policy`, and Czech equivalents).
  4. **`Service` + Nested `OfferCatalog`:** Generated on `/en/services` and `/cs/sluzby` directly from the localized `servicesData` catalog, modeling all 3 parent service categories and all 10 individual `Offer` / `Service` items.

---

## 3. Bilingual Routing, Canonicalization & Crawlability

### Eliminated Duplicate Diacritic URLs & Internal Redirect Loops
- **Files:** `src/middleware.ts`, `src/components/Header.tsx`, `src/components/Footer.tsx`, `src/components/LanguageSwitcher.tsx`, `src/components/QuizWizard.tsx`, `src/components/ConsultationWizard.tsx`, `src/app/[locale]/page.tsx`.
- **Implementation:**
  - Replaced the transparent rewrite of `/cs/služby` with a **308 Permanent Redirect** to canonical `/cs/sluzby` so search engines never index two duplicate URLs for the Czech services page.
  - Normalized every internal link across navigation, footer, homepage CTAs, quiz outcomes, consultation redirects, and the language switcher to point directly to `/cs/sluzby`.
  - Enforced **14 explicit 308 permanent redirects** for cross-locale path mismatches (e.g., `/en/kontakt` → `/en/contact`, `/cs/services` → `/cs/sluzby`, `/en/služby` → `/en/services`).

### Single-Hop Bare Slug Resolution & Q-Weighted Locale Detection
- **Files:** `src/middleware.ts`, `src/lib/seo.ts` (`detectLocale`).
- **Implementation:**
  - Replaced naive substring matching (`acceptLanguage.includes('cs')`) with a full **q-weighted `Accept-Language` parser** (`detectLocale`) that sorts language tags by quality factor (`q=`), ensuring e.g. `en-US,en;q=0.9,cs;q=0.1` resolves to `en` while `cs-CZ,cs;q=0.9,en;q=0.8` and `sk-SK` resolve to `cs`.
  - Added `bareSlugMap` in middleware so unprefixed URLs (e.g., `/contact`, `/sluzby`, `/o-nas`) redirect directly in **one hop** to the canonical localized URL for the detected locale (avoiding `/contact` → `/cs/contact` → `/cs/kontakt` redirect chains).
  - Updated middleware `matcher` to bypass `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, `apple-touch-icon.png`, and static assets directly.

### Crawlable Language Switcher
- **File:** `src/components/LanguageSwitcher.tsx`
- **Implementation:** Replaced JavaScript `router.push()` `<button>` controls with semantic Next.js `<Link>` anchors carrying explicit `hrefLang="en"` / `hrefLang="cs"`, `lang`, and `aria-current="page"`, allowing search engine crawlers to discover localized page equivalents through standard HTML link extraction.

---

## 4. Metadata Architecture, Sitemap, Robots & 404 Hygiene

### Centralized `buildPageMetadata()`
- **Files:** `src/lib/seo.ts`, `src/app/layout.tsx`, `src/app/[locale]/layout.tsx`, and all route `page.tsx` files.
- **Implementation:**
  - Every route delegates metadata construction to `buildPageMetadata()`, guaranteeing consistent canonical URLs, bidirectional `hreflang` alternates (`en`, `cs`, `x-default`), `robots` directives (`max-image-preview: 'large'`, `max-snippet: -1`, `max-video-preview: -1`), localized OpenGraph (`cs_CZ` / `en_US`, `1200×630` image, `siteName`), and `summary_large_image` Twitter Cards without child routes accidentally overwriting parent OG images.
  - Added `Viewport` export (`themeColor: '#f8f6f3'`), `applicationName`, `authors`, `creator`, `publisher`, and `formatDetection` in `src/app/layout.tsx`.

### Deterministic Bilingual XML Sitemap & Robots Policy
- **Files:** `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/manifest.ts`
- **Implementation:**
  - Replaced per-request `new Date()` in `sitemap.ts` with a deterministic release timestamp (`LAST_MODIFIED = new Date('2026-04-01T00:00:00.000Z')`) so crawlers do not see falsified daily modification dates.
  - Emits all **14 bilingual URLs** with full `alternates.languages` (`en`, `cs`, `x-default`) and tailored `changeFrequency` (`weekly` for home/services, `monthly` for about/contact/consultation/quiz, `yearly` for privacy policy).
  - `robots.ts` allows `/` for `*`, disallows `/api/`, and references `https://aurea-socials.com/sitemap.xml`.
  - Added `src/app/manifest.ts` generating `/manifest.webmanifest` with brand icons and theme colors.

### 404 Non-Indexation
- **Files:** `src/app/not-found.tsx`, `src/app/[locale]/not-found.tsx`
- **Implementation:** Root `not-found.tsx` runs as a Server Component exporting `robots: { index: false, follow: false }` and a dedicated 404 `<title>`, paired with a locale-aware `[locale]/not-found.tsx` fallback.

---

## 5. Semantic HTML, Media Priority & Caching

- **Strict Single-`<h1>` Hierarchy:** Audited and refactored heading levels across `HomePage`, `AboutPage`, `ContactForm`, `QuizWizard`, and `ConsultationWizard` so every page exposes exactly one top-level `<h1>`, followed by sequential `<h2>` section headings and `<h3>` card titles (replacing misused `<h1>`/`<h6>` styling tags).
- **LCP & Font Preloading:**
  - Added `<link rel="preload" as="font" type="font/woff2" crossOrigin="anonymous">` for `Juana Regular.woff2` and `ApfelGrotezk-Regular.woff2` in `src/app/[locale]/layout.tsx` (paired with `font-display: swap`).
  - Upgraded the homepage hero image `alt` text to descriptive localized agency context and removed unnecessary `priority` loading from below-the-fold `audience.webp` on `AboutPage` so above-the-fold `about-portrait.webp` holds uncontested priority.
- **Immutable Static Caching (`next.config.js`):** Configured `Cache-Control: public, max-age=31536000, immutable` on `/fonts/(.*)` and `/images/(.*)`.

---

## 6. Automated SEO Test Coverage

SEO invariants are guarded by automated unit tests in `tests/unit.test.mjs` (`npm test`, 9/9 passing):
- **`Sitemap` test:** Asserts all 14 bilingual URLs, valid `Date` timestamps, priorities, and `en` / `cs` / `x-default` alternates.
- **`Robots` test:** Verifies allow `/`, disallow `['/api/']`, and canonical sitemap reference.
- **`SEO` helper & JSON-LD test:** Validates `buildPageMetadata()` output (canonical, `hreflang`, OG image preservation, Twitter tags) and schema structures for `ProfessionalService`, `WebSite`, `BreadcrumbList`, and `Service` + `OfferCatalog`.
- **`Middleware` q-weight test:** Confirms `detectLocale()` handles weighted `Accept-Language` headers accurately across `en`, `cs`, `sk`, and fallback languages.

---

## 7. Post-Deployment Verification Plan

Because production deployment has not taken place yet, live field audits are scheduled immediately following launch:
- Multi-region Lighthouse audits (Desktop & Mobile) to record real Core Web Vitals (FCP, LCP, TBT, CLS) and category scores.
- Rich Results Test & Schema Markup Validator verification against the live `https://aurea-socials.com` deployment.
- Submission of `https://aurea-socials.com/sitemap.xml` to Google Search Console and Seznam Webmaster.
