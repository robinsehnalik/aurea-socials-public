# aurea-socials.com (Aurea Socials) — Architectural Case Study

> **Notice on Proprietary Code & NDA Compliance:**  
> This website was rebuilt and delivered as a commercial engagement for a paying client.  
> To protect client intellectual property, copyrighted assets, and proprietary brand designs,  
> the production source repository remains private. This repository serves as an objective  
> architectural breakdown, i18n routing review, and sanitized code showcase.

[🔗 Visit Live Website](https://aurea-socials.com) · [📐 System Architecture](architecture.md) · [👤 Return to Portfolio](https://sehnalik.com)

---

## Overview & Scope

| Attribute | Specification |
| :--- | :--- |
| **Site Type** | Bilingual Boutique Creative Agency Site & Interactive Lead Qualification Platform |
| **Status** | Live in Production |
| **Framework & Runtime** | Next.js 14 (`^14.2.15`, App Router) / React 18 (`^18.3.1`) / TypeScript 5 (`^5.4.5`) |
| **Production Dependencies** | 3 runtime packages only (`next`, `react`, `react-dom`) — zero third-party UI, CSS, form, or i18n libraries |
| **Styling & Typography** | Native CSS3 with CSS Custom Properties, fluid `clamp()` scale, self-hosted `.woff2` fonts (`Juana`, `ApfelGrotezk`) |
| **Internationalization** | Custom bilingual routing (`en` / `cs`) with 7 localized route pairs, 308 canonical redirects, and diacritic rewrites |
| **Backend & Mail** | Stateless Next.js Route Handlers (`/api/contact`, `/api/consultation`) + direct Resend REST API (`fetch`) |
| **Persistence & Privacy** | Zero server database, zero analytics/marketing cookies (`sessionStorage` only for dismissible banner) |
| **Automated Testing** | Node.js native test runner (`node --test`), 7 unit tests covering rate limiting, i18n parity, routing, quiz scoring, assets, sitemap, and robots |
| **Architecture Specification** | Single unified master document in [`architecture.md`](architecture.md) |

---

## Key Engineering Highlights

- **Minimal Dependency Footprint:** Ships with only `next`, `react`, and `react-dom` in `dependencies`. Routing redirects, translation dictionaries, multi-step wizards, accordions, infinite marquee, email dispatch, and IP rate limiting are all implemented directly in TypeScript and CSS without external libraries.
- **Bilingual Route Parity & Canonicalization:** Every page has native English and Czech slugs (`/en/services` ⇄ `/cs/sluzby`, `/en/about` ⇄ `/cs/o-nas`, `/en/contact` ⇄ `/cs/kontakt`, `/en/consultation` ⇄ `/cs/konzultace`, `/en/quiz` ⇄ `/cs/kviz`, `/en/privacy-policy` ⇄ `/cs/zasady-ochrany-osobnich-udaju`). Middleware enforces 308 permanent redirects on cross-locale mismatches (e.g., `/en/kontakt` → `/en/contact`) and transparently rewrites diacritic Czech paths (`/cs/služby` → `/cs/sluzby`). Czech route entry points re-export the shared page components and `generateMetadata`, keeping zero duplicated page logic.
- **Client-Side Diagnostic Quiz & 9-Step Consultation Wizard:**
  - The diagnostic quiz (`/quiz`, `/kviz`) evaluates 5 multiple-choice questions against a deterministic 6-category scoring matrix (`strategie`, `sprava`, `obsah`, `ugc_konzultace`, `web`, `universal`) entirely in the browser with no server storage, deep-linking the winning recommendation straight to `/services?service=<id>`.
  - The consultation wizard (`/consultation`, `/konzultace`) implements an 11-state flow (intro, 9 validated input steps including a multi-select business type picker with custom entry, and an async submission state machine).
- **Deep-Linkable Two-Level Services Accordion:** Supports URL query targeting (`?section=<id>` and `?service=<id>`) to automatically expand the matching category and service panel, then smooth-scroll while compensating for the dynamic sticky header height (`#article-header`).
- **Adaptive Overflow Header:** Uses a hidden measurement list and `ResizeObserver` to detect when inline navigation links would overflow their container, automatically switching to a fullscreen drawer while synchronizing `--header-height` to prevent content overlap.
- **Stateless Lead Pipeline & Input Sanitization:** Form endpoints enforce bounded fixed-window in-memory IP rate limiting (`5` requests / `10` minutes, `5,000`-key memory cap with oldest-20% eviction), silent honeypot checks (`_hp` / `_gotcha`), server-side field length caps, HTML entity escaping (`escapeHtml`), and protocol-restricted URL sanitization (`safeHref` allowing only `http:`/`https:`).
- **Privacy by Design & GDPR Compliance:** No persistent user database on the web server and no third-party tracking or marketing cookies. Leads are forwarded directly to the business inbox via Resend's REST API, and rate-limit records live only in ephemeral server RAM for up to 10 minutes.

---

## Multilingual SEO & Metadata Implementation

Every localized route implements explicit metadata and crawler controls via Next.js App Router Metadata APIs:

- **Per-Route Canonical & `hreflang` Alternates:** `generateMetadata` on each page emits localized `<title>`, `<meta name="description">`, canonical URLs, `hreflang` pairs (`en`, `cs`, `x-default`), OpenGraph tags (`cs_CZ` / `en_US` + `1200×630` social card), and `summary_large_image` Twitter metadata.
- **Dynamic Bilingual XML Sitemap (`src/app/sitemap.ts`):** Emits all 14 public URLs (7 EN + 7 CS) with cross-language `alternates.languages` mappings and weighted priorities (`1.0` home down to `0.3` privacy policy).
- **Crawler Boundaries (`src/app/robots.ts`):** Allows public indexing across `/` while disallowing `/api/` endpoints and pointing crawlers to `https://aurea-socials.com/sitemap.xml`.
- **Media & Font Delivery:** `next.config.js` enables AVIF and WebP output via `next/image`, hero imagery uses `priority` loading with explicit `sizes`, and self-hosted `.woff2` fonts use `font-display: swap`.

For full architectural details, Mermaid sequence/flow diagrams, and explicit design trade-offs, see **[`architecture.md`](architecture.md)**.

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
