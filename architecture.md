# System Architecture & Technical Specification — Aurea Socials

**Project:** Aurea Socials (`aurea-socials.com`, pending production deployment)  
**Repository Type:** Public Architectural Reference (Production source remains private under client NDA)  
**Stack:** Next.js 14 (`^14.2.15`, App Router), React 18 (`^18.3.1`), TypeScript 5 (`^5.4.5`), Native CSS3, Resend REST API  

---

## 1. Architectural Overview & Design Principles

Aurea Socials is a bilingual (`en` / `cs`) marketing website and interactive lead-qualification platform for a boutique social media, content production, and web agency. The architecture deliberately minimizes runtime complexity and third-party dependencies:

1. **Three-Dependency Runtime:** `package.json` contains only `next`, `react`, and `react-dom` in production `dependencies`. There is no CSS framework, no external i18n package, no form library, no icon library, and no mail SDK.
2. **Static Pre-Rendering + Stateless API Handlers:** Public routes under `src/app/[locale]/` statically generate both locale trees via `generateStaticParams()`, while `/api/contact` and `/api/consultation` run as stateless `POST` Route Handlers that validate input and dispatch directly to Resend over `fetch`.
3. **Zero Server Database & Cookie-Free Operation:** No inquiry data is persisted in a web database. Forms forward directly to email; the diagnostic quiz runs entirely in browser memory; and the only client storage used is `sessionStorage` to remember dismissal of the top quiz banner.
4. **Fluid Native CSS System:** Typography, spacing, and layout adapt continuously via CSS Custom Properties and `clamp()` on a `62.5%` root scale (`1rem = 10px`), paired with preloaded self-hosted `.woff2` fonts (`Juana` display serif and `ApfelGrotezk` sans-serif).

### High-Level System Topology

```mermaid
flowchart LR
    Browser["Client Browser"] --> MW["Next.js Middleware - Q-Weighted Locale & 308 Canonicals"]
    MW -->|Page Routes| AppRouter["App Router Pages - src/app/locale/*"]
    MW -->|Bypass /api| API["API Route Handlers - /api/contact & /api/consultation"]

    AppRouter --> Dict["Typed Dictionaries - src/lib/i18n.ts + messages.ts"]
    AppRouter --> SEO["Metadata & JSON-LD - src/lib/seo.ts + JsonLd.tsx"]
    AppRouter --> Assets["Static Assets & next/image - AVIF/WebP + preloaded woff2"]

    API --> RL["In-Memory Rate Limiter - src/lib/rate-limit.ts"]
    API --> Val["Honeypot + Bounds + Regex Validation"]
    Val --> Mail["Email Formatter & Sanitizer - src/lib/email.ts"]
    Mail -->|HTTPS POST| Resend["Resend REST API"]
    Resend --> Inbox["Agency Inbox"]
```

---

## 2. Production Directory Structure

```text
src/
├── middleware.ts                         # Q-weighted locale detection, single-hop bare slugs, 308 canonicals
├── app/
│   ├── layout.tsx                        # Global Viewport, metadataBase, icons, OG/Twitter defaults, globals.css
│   ├── page.tsx                          # Root fallback redirect('/en')
│   ├── not-found.tsx                     # Root Server Component 404 with robots: noindex, nofollow
│   ├── error.tsx                         # Route-level error boundary with reset & localized fallback
│   ├── global-error.tsx                  # Root fatal error boundary
│   ├── manifest.ts                       # Dynamic Web App Manifest (/manifest.webmanifest)
│   ├── robots.ts                         # Dynamic robots.txt (disallow /api/, reference sitemap.xml)
│   ├── sitemap.ts                        # Deterministic bilingual sitemap.xml (14 URLs with x-default hreflang)
│   ├── api/
│   │   ├── contact/route.ts              # POST /api/contact inquiry handler
│   │   └── consultation/route.ts         # POST /api/consultation application handler
│   └── [locale]/
│       ├── layout.tsx                    # generateStaticParams(['en','cs']), font preloads, global JSON-LD, Header/Footer
│       ├── not-found.tsx                 # Locale-aware 404 fallback inside localized shell
│       ├── page.tsx                      # Homepage (Hero, Rotator, Marquee, Services Grid, CTAs)
│       ├── about/page.tsx                # EN About page + BreadcrumbList JSON-LD
│       ├── o-nas/page.tsx                # CS re-export of about/page.tsx
│       ├── services/page.tsx             # EN Services catalog + OfferCatalog & BreadcrumbList JSON-LD
│       ├── sluzby/page.tsx               # CS re-export of services/page.tsx
│       ├── contact/page.tsx              # EN Contact page + BreadcrumbList JSON-LD
│       ├── kontakt/page.tsx              # CS re-export of contact/page.tsx
│       ├── consultation/page.tsx         # EN 9-step Consultation Wizard + BreadcrumbList JSON-LD
│       ├── konzultace/page.tsx           # CS re-export of consultation/page.tsx
│       ├── quiz/page.tsx                 # EN 5-question Diagnostic Quiz + BreadcrumbList JSON-LD
│       ├── kviz/page.tsx                 # CS re-export of quiz/page.tsx
│       ├── privacy-policy/page.tsx       # EN GDPR Privacy Policy + BreadcrumbList JSON-LD
│       └── zasady-ochrany-osobnich-udaju/page.tsx # CS re-export of privacy-policy/page.tsx
├── components/
│   ├── JsonLd.tsx                        # XSS-safe <script type="application/ld+json"> renderer (\u003c escaping)
│   ├── Header.tsx                        # Sticky header, ResizeObserver overflow switch, sessionStorage banner
│   ├── Footer.tsx                        # Legal § 435 NOZ block, clipboard email copy, social reels (hidden on wizards)
│   ├── LanguageSwitcher.tsx              # Crawlable <Link hrefLang> switcher preserving canonical slug parity
│   ├── Logo.tsx                          # Inline brand wordmark SVG
│   ├── Button.tsx                        # Parameterized Link/button component with CSS-variable hover tokens
│   ├── HeroRotator.tsx                   # 3.5s interval rotating hero headline phrases
│   ├── Marquee.tsx                       # Dual-track full-bleed CSS keyframe ticker
│   ├── Accordion.tsx                     # Single-level accessible accordion (About values)
│   ├── ServicesAccordion.tsx             # Two-level accordion with ?section= and ?service= deep-linking
│   ├── ContactForm.tsx                   # 11-field validated inquiry form + status modal + lazy Google Maps embed
│   ├── ConsultationWizard.tsx            # 11-state (intro + 9 steps + result) guided intake wizard
│   └── QuizWizard.tsx                    # 7-state (intro + 5 questions + outcome) deterministic scoring quiz
├── lib/
│   ├── seo.ts                            # buildPageMetadata(), detectLocale(), Schema.org JSON-LD builders
│   ├── i18n.ts                           # getMessages(locale) and isValidLocale() type guard
│   ├── messages.ts                       # Strongly typed EN & CS translation dictionaries
│   ├── rate-limit.ts                     # Bounded fixed-window per-IP in-memory rate limiter
│   └── email.ts                          # escapeHtml(), safeHref(), Resend REST dispatcher, HTML email templates
└── styles/
    └── globals.css                       # Design tokens, @font-face declarations, responsive layout rules
```

---

## 3. Internationalization (i18n) & Routing Architecture

### 3.1 Middleware Resolution Flow (`src/middleware.ts`)

`src/middleware.ts` runs on all non-static, non-API requests (configured via `matcher` excluding `api`, `_next/static`, `_next/image`, `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, `images`, and `fonts`).

```mermaid
flowchart TD
    Req["Incoming Request"] --> StaticCheck{"Static asset, /api, or dotted filename?"}
    StaticCheck -- Yes --> Pass["NextResponse.next"]
    StaticCheck -- No --> Decode["decodeURIComponent + strip trailing slash"]
    Decode --> CanonMap{"Matches 14-entry 308 redirect table?"}
    CanonMap -- Yes --> R308["308 Permanent Redirect to canonical locale slug"]
    CanonMap -- No --> HasLocale{"Starts with /en or /cs?"}
    HasLocale -- Yes --> Render["NextResponse.next - Render locale route"]
    HasLocale -- No --> AcceptLang["Q-weighted detectLocale on Accept-Language header"]
    AcceptLang --> BareMap["Resolve bareSlugMap for detected locale"]
    BareMap --> SingleHop["Single-hop redirect to /locale/canonical-slug"]
```

### 3.2 Canonical Route Table & Zero-Duplication Re-Exports

All Czech route files (e.g., `src/app/[locale]/sluzby/page.tsx`) re-export `default` and `generateMetadata` from their English sibling (`../services/page`), maintaining clean localized URLs with zero duplicated JSX or metadata code.

| Page | Canonical EN | Canonical CS | Cross-Locale / Diacritic / Bare Handling |
| :--- | :--- | :--- | :--- |
| Home | `/en` | `/cs` | `/` redirects via q-weighted `Accept-Language` (`cs`/`sk` → `/cs`, default `/en`) |
| About | `/en/about` | `/cs/o-nas` | `/en/o-nas` → 308 `/en/about`; `/cs/about` → 308 `/cs/o-nas`; bare `/about` or `/o-nas` → single-hop canonical |
| Services | `/en/services` | `/cs/sluzby` | `/en/sluzby` & `/en/služby` → 308 `/en/services`; `/cs/services` & `/cs/služby` → 308 `/cs/sluzby` |
| Contact | `/en/contact` | `/cs/kontakt` | `/en/kontakt` → 308 `/en/contact`; `/cs/contact` → 308 `/cs/kontakt` |
| Consultation | `/en/consultation` | `/cs/konzultace` | `/en/konzultace` → 308 `/en/consultation`; `/cs/consultation` → 308 `/cs/konzultace` |
| Quiz | `/en/quiz` | `/cs/kviz` | `/en/kviz` → 308 `/en/quiz`; `/cs/quiz` → 308 `/cs/kviz` |
| Privacy Policy | `/en/privacy-policy` | `/cs/zasady-ochrany-osobnich-udaju` | Cross-locale mismatches → 308 permanent redirect |

### 3.3 Crawlable Language Switching

`LanguageSwitcher.tsx` renders standard Next.js `<Link>` elements (`hrefLang="en"` / `hrefLang="cs"`, `lang`, `aria-current`) mapping the current `pathname` directly to the canonical slug of the target locale (`/cs/sluzby`, `/en/services`, etc.), allowing both users and search crawlers to traverse locale pairs without JavaScript interception.

---

## 4. Interactive State Machines & UI Patterns

### 4.1 Service Diagnostic Quiz (`src/components/QuizWizard.tsx`)

- **States:** `0` (intro with `<h1>`) → `1..5` (questions: current situation, biggest priority, visual identity status, current content cadence, content goal) → `6` (computed recommendation).
- **Scoring Algorithm:** Each of the 21 answer codes (`A1`–`E5`) maps to one or more service buckets: `strategie`, `sprava`, `obsah`, `ugc_konzultace`, `web`, `universal`. On completion, bucket counts are sorted descending. If a single bucket holds a strict top score (`topKeys.length === 1`), it is returned; ties or empty scores fall back to `universal` (directing to `/consultation` or `/konzultace`).
- **Outcome Routing:** Specific service recommendations link to `/${locale}/${servicesSlug}?service=<serviceId>` (`services` or canonical `sluzby`), triggering auto-expansion in `ServicesAccordion`.
- **Privacy:** Runs 100% in React client state; answers are never posted to a backend.

### 4.2 Multi-Step Consultation Wizard (`src/components/ConsultationWizard.tsx`)

- **States:** `0` (intro with `<h1>`) → `1..9` (validated input steps) → `10` (async submission state: `loading` | `success` | `error`).
- **Step Validation Rules:**
  1. **Full Name:** At least 2 whitespace-separated tokens, each `>= 2` characters.
  2. **Phone Number:** Minimum 9 numeric digits after stripping formatting.
  3. **Email:** Format check via `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`.
  4. **Links:** Required non-empty website / social profile links.
  5. **Business Type:** Multi-select dropdown backed by 7 localized options with explanatory notes (parity-checked by unit tests) plus custom entry addition/removal.
  6. **Biggest Challenge:** Required free-text description.
  7. **Ideal Collaboration:** Required free-text description.
  8. **Why Aurea Socials:** Required free-text description.
  9. **Monthly Marketing Budget:** Required single-select tier.
- **UX Details:** Keyboard `Enter` advances single-line input steps, auto-focuses the active field after each 250ms transition, and renders a fixed `6px` bottom progress bar (`(stepIndex / 9) * 100%`). Both `Header` (minimal mode without nav/banner) and `Footer` (returns `null`) strip navigation chrome on `/consultation`, `/konzultace`, `/quiz`, and `/kviz`.

### 4.3 Deep-Linkable Services Accordion (`src/components/ServicesAccordion.tsx`)

- Two-level hierarchy: 3 parent categories (`socialsServices`, `contentServices`, `webServices`) containing 10 individual services (`socialsManagement`, `socialsAudit`, `socialsStrategy`, `contentUGC`, `contentUGCConsultation`, `contentVideo`, `contentPhoto`, `web`, `webEshop`, `webApp`).
- Wrapped in `<Suspense fallback={null}>` on `services/page.tsx` so `useSearchParams()` stays compatible with static rendering.
- When `?section=` or `?service=` is present, opens the relevant category/service and smooth-scrolls using `window.scrollY + rect.top - headerHeight - 20` so sticky header height never obscures the opened panel.

### 4.4 Adaptive Overflow Header (`src/components/Header.tsx`)

- Measures the rendered width of navigation items via an off-screen hidden `<ul>` (`aria-hidden="true"`) and compares it against the menu container width via `ResizeObserver`. If links would collide (or viewport `<= 880px`), switches cleanly to the fullscreen hamburger drawer.
- A second `ResizeObserver` continuously syncs the header's live height into `document.body.style.paddingTop` and `--header-height`, ensuring dismissal of the announcement banner never leaves a gap or overlaps content.

---

## 5. Styling, Typography & Layout Architecture

### 5.1 Design Tokens (`src/styles/globals.css`)

The stylesheet sets `html { font-size: 62.5%; }` (`1rem = 10px`) and defines semantic tokens in `:root`:

```css
:root {
  --color-primary: #9b8464;
  --color-secondary: #d6c9b6;
  --color-ascent: #d8b26f;
  --color-ascent-2: #ded1ba;
  --color-background: #f8f6f3;
  --color-text: #1c1c19;
  --color-success: #17c964;
  --color-error: #f31260;

  --font-primary: 'Juana', Georgia, serif;
  --font-secondary: 'ApfelGrotezk', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;

  --fontsize-larger: clamp(3rem, 6vw, 8rem);
  --fontsize-h1: clamp(2.2rem, 4vw, 4.2rem);
  --fontsize-p: clamp(1.6rem, 1.3rem + 0.3vw, 1.8rem);
  --padding-page-sides: clamp(1rem, 5vw, 12rem);
}
```

### 5.2 Full-Bleed Breakout Marquee

The infinite ticker (`Marquee.tsx`) renders two identical `.showcase_group` tracks inside a full-bleed breakout wrapper (`width: 100vw; left: 50%; margin-left: -50vw`) so it spans edge-to-edge regardless of parent container max-width constraints.

---

## 6. API Layer, Security & Email Dispatch

### 6.1 Request Processing Flow

Both `/api/contact` (`src/app/api/contact/route.ts`) and `/api/consultation` (`src/app/api/consultation/route.ts`) share the same defensive pipeline:

```mermaid
sequenceDiagram
    participant Client
    participant Route as POST /api/contact or /api/consultation
    participant RL as rate-limit.ts (In-Memory Map)
    participant Mail as email.ts (escapeHtml / safeHref)
    participant Resend as Resend REST API

    Client->>Route: POST JSON payload
    Route->>RL: checkRateLimit(req, { maxRequests: 5, windowMs: 600000 })
    alt Limit Exceeded
        RL-->>Route: { allowed: false, remaining: 0 }
        Route-->>Client: 429 Too Many Requests
    else Honeypot Present (_hp or _gotcha)
        Route-->>Client: 200 OK (Silent Drop, no email sent)
    else Invalid Types / Length Bounds / Email Regex
        Route-->>Client: 400 Bad Request
    else Valid Request
        Route->>Mail: sendContactEmail / sendConsultationEmail
        Mail->>Mail: Escape all HTML fields & allowlist http(s) links
        alt RESEND_API_KEY configured
            Mail->>Resend: POST https://api.resend.com/emails
            Resend-->>Mail: 200 OK or Error
            Mail-->>Route: { success }
            Route-->>Client: 200 OK (or 502 Bad Gateway on upstream failure)
        else Local Dev (No API Key)
            Mail-->>Route: { success: true, simulated: true }
            Route-->>Client: 200 OK
        end
    end
```

### 6.2 Rate Limiter Implementation & Honest Trade-Offs (`src/lib/rate-limit.ts`)

- **Algorithm:** Fixed-window counter per IP address (`maxRequests: 5`, `windowMs: 600_000` = 10 minutes).
- **IP Extraction Priority:** `cf-connecting-ip` → `x-real-ip` → first entry of `x-forwarded-for` → `'anonymous'`.
- **Memory Protection:** Expired records are swept every 5 minutes (`CLEANUP_INTERVAL_MS = 300_000`). If the map reaches `MAX_STORE_CAPACITY` (`5,000` entries), a forced sweep runs and evicts the oldest 20% of entries to prevent memory exhaustion under spoofed-IP floods.
- **Architectural Trade-Off:** Because the map lives in process memory rather than an external store (e.g., Redis/KV), counters are isolated per runtime instance and reset on cold starts. This is an intentional simplicity trade-off for a low-volume brochure/lead site to avoid managing external database infrastructure.

### 6.3 Sanitization, HTTP Security & Caching Headers

- **HTML & URL Injection Defense (`src/lib/email.ts`):** Every user-supplied string is passed through `escapeHtml()` before interpolation into HTML email templates. External links pass through `safeHref()`, which rejects any non-`http:`/`https:` scheme (blocking `javascript:` and `data:` URIs) and auto-prefixes bare domains with `https://`.
- **HTTP Headers (`next.config.js`):**
  - Applied globally on `/(.*)`: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
  - Applied on `/fonts/(.*)` and `/images/(.*)`: `Cache-Control: public, max-age=31536000, immutable`.

---

## 7. Technical SEO, Structured Data & Performance Readiness

### 7.1 Technical SEO & Schema.org Implementation

Search engine discoverability and bilingual clarity are handled via `src/lib/seo.ts`, `src/components/JsonLd.tsx`, and Next.js Metadata Routes:
- **Schema.org JSON-LD:** Global `ProfessionalService` (`#organization`) + `WebSite` (`#website`), per-page `BreadcrumbList`, and a dynamic `Service` + `OfferCatalog` on `/services` & `/sluzby`.
- **Centralized Metadata (`buildPageMetadata`):** Preserves OpenGraph (`cs_CZ`/`en_US`, `1200×630` card), Twitter Cards, canonical URLs, `hreflang` (`en`, `cs`, `x-default`), and `googleBot` rich preview directives across every page.
- **Crawl & Indexation Discipline:** Deterministic `sitemap.ts` (14 bilingual entries with fixed `LAST_MODIFIED` and `x-default` alternates), `robots.ts` disallowing `/api/`, `/manifest.webmanifest` via `manifest.ts`, `noindex, nofollow` on root `not-found.tsx`, and strict single-`<h1>` hierarchy per page.
- **Asset Preloading:** Preloads self-hosted `Juana Regular.woff2` and `ApfelGrotezk-Regular.woff2` in `src/app/[locale]/layout.tsx` (`font-display: swap`), enables `['image/avif', 'image/webp']` in `next.config.js`, and scopes `priority` strictly to above-the-fold images.

For the complete SEO breakdown and post-deployment verification plan, see **[`seo.md`](seo.md)**.

### 7.2 Core Web Vitals Benchmarks (Pending Deployment)

Production deployment has not yet occurred. Multi-region Lighthouse benchmarks (Desktop & Mobile) and visual UI captures will be recorded and added here once the rebuild is deployed live.

---

## 8. Automated Verification Suite

Tests run with zero external test framework dependencies via Node.js's built-in test runner:

```bash
npm test   # executes: node --test tests/*.test.mjs
```

All 9 unit tests in `tests/unit.test.mjs` verify:
1. **Rate Limiter:** Allows up to `maxRequests`, blocks the `(n+1)`th request from the same IP, and isolates separate IPs.
2. **Consultation Wizard i18n Parity:** Asserts exact 1:1 alignment of 7 `businessType` options and 7 explanatory notes across both `en` and `cs` dictionaries.
3. **Canonical Routing Map:** Verifies cross-locale and diacritic redirect mappings (`/en/kontakt`, `/cs/contact`, `/en/služby`, `/en/o-nas`, `/cs/about`).
4. **Quiz Scoring Engine:** Validates deterministic outcome selection for clear category vectors (`web`, `obsah`) and fallback behavior.
5. **Asset Integrity:** Confirms on-disk existence and non-zero byte sizes for all 22 required `.webp`, `.svg`, `.ico`, `.png`, and `.jpg` public assets.
6. **Sitemap Output:** Asserts exactly 14 bilingual entries with valid `Date` timestamps, priorities `(0, 1]`, and `en` / `cs` / `x-default` language alternates.
7. **Robots Policy:** Asserts wildcard allow `/`, disallow `['/api/']`, and canonical sitemap URL.
8. **SEO Metadata & JSON-LD Builders:** Validates `buildPageMetadata()` (canonical, `hreflang`, OG images, Twitter tags) and outputs for `ProfessionalService`, `WebSite`, `BreadcrumbList`, and `Service` + `OfferCatalog`.
9. **Q-Weighted Locale Detection:** Asserts `detectLocale()` parses quality weights accurately across `en`, `cs`, `sk`, unsupported locales, and empty headers.

---

## 9. Showcase Components & Sanitized Patterns

To illustrate real production patterns safely without disclosing proprietary copy or assets, this repository provides:

1. **[`components/SanitizedQuizWizard.tsx`](components/SanitizedQuizWizard.tsx)** — Client-side deterministic 5-question diagnostic quiz with weighted multi-category scoring and deep-link routing.
2. **[`components/SanitizedServicesAccordion.tsx`](components/SanitizedServicesAccordion.tsx)** — Two-level expandable service catalog with URL query deep-linking (`?section=` / `?service=`) and sticky-header scroll offset handling.
3. **[`examples/sanitized-api-pattern.ts`](examples/sanitized-api-pattern.ts)** — Bounded in-memory fixed-window IP rate limiter, `escapeHtml` / `safeHref` sanitization utilities, and API inquiry payload validation.
