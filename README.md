# aurea-socials.com (Aurea Socials) — Architectural Case Study

> **Notice on Proprietary Code & NDA Compliance:**  
> This website was rebuilt and delivered as a commercial engagement for a paying client.  
> To protect client intellectual property, copyrighted assets, and proprietary brand designs,  
> the production source repository remains private. This repository serves as an objective  
> architectural breakdown, i18n routing review, technical SEO report, and sanitized code showcase.

[📐 System Architecture](architecture.md) · [🔍 SEO Strategy](seo.md) · [👤 Return to Portfolio](https://sehnalik.com)

---

## Overview & Scope

| Attribute | Specification |
| :--- | :--- |
| **Site Type** | Bilingual Boutique Creative Agency Site & Interactive Lead Qualification Platform |
| **Status** | Completed — Pending Production Deployment (target domain: `aurea-socials.com`) |
| **Framework & Runtime** | Next.js 14 (`^14.2.15`, App Router) / React 18 (`^18.3.1`) / TypeScript 5 (`^5.4.5`) |
| **Production Dependencies** | 3 runtime packages only (`next`, `react`, `react-dom`) — zero third-party UI, CSS, form, or i18n libraries |
| **Styling & Typography** | Native CSS3 with CSS Custom Properties, fluid `clamp()` scale, self-hosted `.woff2` fonts (`Juana`, `ApfelGrotezk`) |
| **Internationalization** | Custom bilingual routing (`en` / `cs`) with 7 localized route pairs, single-hop bare-slug redirects, 308 canonicals, and q-weighted `Accept-Language` negotiation |
| **Backend & Mail** | Stateless Next.js Route Handlers (`/api/contact`, `/api/consultation`) + direct Resend REST API (`fetch`) |
| **Persistence & Privacy** | Zero server database, zero analytics/marketing cookies (`sessionStorage` only for dismissible banner) |
| **Automated Testing** | Node.js native test runner (`node --test`), 9 unit tests covering rate limiting, i18n parity, routing, quiz scoring, assets, sitemap, robots, JSON-LD/metadata, and q-weighted locale detection |
| **Architecture Specification** | Single unified master document in [`architecture.md`](architecture.md) |
| **SEO & Crawl Strategy** | Technical SEO, JSON-LD, and bilingual canonicalization report in [`seo.md`](seo.md) |

---

## Visual Showcase & Interface Gallery

> **Pending Production Deployment:**  
> Desktop and mobile interface screenshots (`images/`) will be captured from the deployed site and added here once production deployment is completed.

---

## Core Web Vitals & Performance Audits

> **Pending Production Deployment:**  
> Real multi-region Lighthouse audits (Desktop & Mobile — FCP, LCP, TBT, CLS, and category scores) will be measured and published here after the rebuilt site is deployed to production. No pre-launch or synthetic estimates are reported.

---

## Technical SEO, Bilingual Crawlability & Structured Data

Technical SEO is engineered directly into the Next.js App Router layer for both English (`en`) and Czech (`cs`) search markets:

- **Schema.org JSON-LD (`src/lib/seo.ts` + `src/components/JsonLd.tsx`):** Every localized route emits XSS-safe JSON-LD defining `ProfessionalService` (`#organization`, with legal entity, Czech `taxID`, Holice address, `areaServed` across CZ & EU, bilingual contact point, and social profiles) and `WebSite` (`#website`). Subpages emit `BreadcrumbList` trails, and `/en/services` & `/cs/sluzby` generate a nested `Service` + `OfferCatalog` schema covering all 3 categories and 10 services.
- **Canonical 308 Redirects & Single-Hop Negotiation (`src/middleware.ts`):** Eliminates duplicate diacritic URLs (`/cs/služby` → `308` `/cs/sluzby`), enforces 14 cross-locale 308 redirects, and maps bare unprefixed paths directly to their canonical localized slug in one hop using a q-weighted `Accept-Language` parser (`detectLocale`).
- **Crawlable Language Switcher & Centralized Metadata:** `LanguageSwitcher.tsx` renders semantic `<Link hrefLang="en"|"cs">` anchors instead of JS-only buttons, while `buildPageMetadata()` guarantees every route preserves canonicals, `hreflang` (`en`, `cs`, `x-default`), `googleBot` preview directives, localized OpenGraph (`cs_CZ`/`en_US`, `1200×630` card), and Twitter metadata.
- **Deterministic Sitemap, Web Manifest & 404 Hygiene:** `sitemap.ts` emits all 14 bilingual URLs with fixed `lastModified` timestamps, per-route `changeFrequency`, and `x-default` alternates; `robots.ts` disallows `/api/`; `manifest.ts` serves `/manifest.webmanifest`; and root `not-found.tsx` enforces `noindex, nofollow`.
- **Semantic HTML, Font Preloading & Immutable Caching:** Strict single-`<h1>` heading hierarchy on every page, `<link rel="preload" as="font">` for self-hosted `.woff2` typefaces, uncontested above-the-fold image `priority`, and `Cache-Control: public, max-age=31536000, immutable` headers on `/fonts/*` and `/images/*`.

For the full technical SEO audit and implementation details, see **[`seo.md`](seo.md)**.

---

## Key Engineering Highlights

- **Minimal Dependency Footprint:** Ships with only `next`, `react`, and `react-dom` in `dependencies`. Routing redirects, translation dictionaries, SEO/JSON-LD builders, multi-step wizards, accordions, infinite marquee, email dispatch, and IP rate limiting are all implemented directly in TypeScript and CSS without external libraries.
- **Zero-Duplication Bilingual Route Parity:** Every page has native English and Czech slugs (`/en/services` ⇄ `/cs/sluzby`, `/en/about` ⇄ `/cs/o-nas`, `/en/contact` ⇄ `/cs/kontakt`, `/en/consultation` ⇄ `/cs/konzultace`, `/en/quiz` ⇄ `/cs/kviz`, `/en/privacy-policy` ⇄ `/cs/zasady-ochrany-osobnich-udaju`). Czech route entry points re-export the shared page components and `generateMetadata`, keeping zero duplicated page logic.
- **Client-Side Diagnostic Quiz & 9-Step Consultation Wizard:**
  - The diagnostic quiz (`/quiz`, `/kviz`) evaluates 5 multiple-choice questions against a deterministic 6-category scoring matrix (`strategie`, `sprava`, `obsah`, `ugc_konzultace`, `web`, `universal`) entirely in the browser with no server storage, deep-linking the winning recommendation straight to `/services?service=<id>` (or `/cs/sluzby?service=<id>`).
  - The consultation wizard (`/consultation`, `/konzultace`) implements an 11-state flow (intro, 9 validated input steps including a multi-select business type picker with custom entry, and an async submission state machine).
- **Deep-Linkable Two-Level Services Accordion:** Supports URL query targeting (`?section=<id>` and `?service=<id>`) to automatically expand the matching category and service panel, then smooth-scroll while compensating for the dynamic sticky header height (`#article-header`).
- **Adaptive Overflow Header:** Uses a hidden measurement list and `ResizeObserver` to detect when inline navigation links would overflow their container, automatically switching to a fullscreen drawer while synchronizing `--header-height` to prevent content overlap.
- **Stateless Lead Pipeline & Input Sanitization:** Form endpoints enforce bounded fixed-window in-memory IP rate limiting (`5` requests / `10` minutes, `5,000`-key memory cap with oldest-20% eviction), silent honeypot checks (`_hp` / `_gotcha`), server-side field length caps, HTML entity escaping (`escapeHtml`), and protocol-restricted URL sanitization (`safeHref` allowing only `http:`/`https:`).
- **Privacy by Design & GDPR Compliance:** No persistent user database on the web server and no third-party tracking or marketing cookies. Leads are forwarded directly to the business inbox via Resend's REST API, and rate-limit records live only in ephemeral server RAM for up to 10 minutes.

---

## Showcase Components & Sanitized Patterns

To demonstrate authentic engineering patterns from the production codebase without exposing client copy, brand assets, or private configurations, the following sanitized modules are included:

- 🧩 [`components/SanitizedQuizWizard.tsx`](components/SanitizedQuizWizard.tsx) — Deterministic 5-question diagnostic quiz state machine with multi-category weighted scoring, tie fallback, and service deep-linking.
- 📂 [`components/SanitizedServicesAccordion.tsx`](components/SanitizedServicesAccordion.tsx) — Two-level expandable catalog with URL query deep-linking (`?section=` / `?service=`) and sticky-header scroll offset calculation.
- 🛡️ [`examples/sanitized-api-pattern.ts`](examples/sanitized-api-pattern.ts) — Bounded fixed-window in-memory IP rate limiter, HTML/URL sanitization (`escapeHtml`, `safeHref`), and structured inquiry payload validation.

---

## Inquiries & Author

Rebuilt & developed by **Robin Sehnalík**.  
For frontend contract availability or portfolio inquiries: [https://sehnalik.com](https://sehnalik.com).

> **Note on Authorship & Origin:**  
> This website was created as a faithful recreation of the agency's previously publicly accessible website. The agency owner for whom the original site had been built lost access to its source code and had no way to recover it; this codebase was therefore independently reconstructed from scratch as a clean-room replica of the public-facing site so the owner could regain full ownership and control over her web presence.
