# System Architecture & Technical Specification — Aurea Socials

**Project:** Aurea Socials ([aurea-socials.com](https://aurea-socials.com))  
**Repository Type:** Public Architectural Reference (Production source remains private under client NDA)  
**Stack:** Next.js 14 (`^14.2.15`, App Router), React 18 (`^18.3.1`), TypeScript 5 (`^5.4.5`), Native CSS3, Resend REST API  

---

## 1. Architectural Overview & Design Principles

Aurea Socials is a bilingual (`en` / `cs`) marketing website and interactive lead-qualification platform for a boutique social media, content production, and web agency. The architecture deliberately minimizes runtime complexity and third-party dependencies:

1. **Three-Dependency Runtime:** `package.json` contains only `next`, `react`, and `react-dom` in production `dependencies`. There is no CSS framework, no external i18n package, no form library, no icon library, and no mail SDK.
2. **Static Pre-Rendering + Stateless API Handlers:** Public routes under `src/app/[locale]/` statically generate both locale trees via `generateStaticParams()`, while `/api/contact` and `/api/consultation` run as stateless `POST` Route Handlers that validate input and dispatch directly to Resend over `fetch`.
3. **Zero Server Database & Cookie-Free Operation:** No inquiry data is persisted in a web database. Forms forward directly to email; the diagnostic quiz runs entirely in browser memory; and the only client storage used is `sessionStorage` to remember dismissal of the top quiz banner.
4. **Fluid Native CSS System:** Typography, spacing, and layout adapt continuously via CSS Custom Properties and `clamp()` on a `62.5%` root scale (`1rem = 10px`), paired with self-hosted `.woff2` fonts (`Juana` display serif and `ApfelGrotezk` sans-serif).

### High-Level System Topology

```mermaid
flowchart LR
    Browser["Client Browser"] --> MW["Next.js Middleware - Locale Detection & 308/Rewrite"]
    MW -->|Page Routes| AppRouter["App Router Pages - src/app/locale/*"]
    MW -->|Bypass /api| API["API Route Handlers - /api/contact & /api/consultation"]

    AppRouter --> Dict["Typed Dictionaries - src/lib/i18n.ts + messages.ts"]
    AppRouter --> Assets["Static Assets & next/image - AVIF/WebP + self-hosted woff2"]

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
├── middleware.ts                         # Locale detection, 308 canonical redirects, diacritic rewrite
├── app/
│   ├── layout.tsx                        # Global metadataBase, icons, OG/Twitter defaults, globals.css import
│   ├── page.tsx                          # Root fallback redirect('/en')
│   ├── not-found.tsx                     # Locale-aware 404 screen (inspects pathname prefix)
│   ├── error.tsx                         # Route-level error boundary with reset & localized fallback
│   ├── global-error.tsx                  # Root fatal error boundary
│   ├── robots.ts                         # Dynamic robots.txt (disallow /api/, reference sitemap.xml)
│   ├── sitemap.ts                        # Dynamic bilingual sitemap.xml (14 URLs with hreflang alternates)
│   ├── api/
│   │   ├── contact/route.ts              # POST /api/contact inquiry handler
│   │   └── consultation/route.ts         # POST /api/consultation application handler
│   └── [locale]/
│       ├── layout.tsx                    # generateStaticParams(['en','cs']), localized metadata, Header/Footer shell
│       ├── page.tsx                      # Homepage (Hero, Rotator, Marquee, Services Grid, CTAs)
│       ├── about/page.tsx                # EN About page
│       ├── o-nas/page.tsx                # CS re-export of about/page.tsx
│       ├── services/page.tsx             # EN Services catalog + deep-linkable accordion
│       ├── sluzby/page.tsx               # CS re-export of services/page.tsx
│       ├── contact/page.tsx              # EN Contact page
│       ├── kontakt/page.tsx              # CS re-export of contact/page.tsx
│       ├── consultation/page.tsx         # EN 9-step Consultation Wizard
│       ├── konzultace/page.tsx           # CS re-export of consultation/page.tsx
│       ├── quiz/page.tsx                 # EN 5-question Service Diagnostic Quiz
│       ├── kviz/page.tsx                 # CS re-export of quiz/page.tsx
│       ├── privacy-policy/page.tsx       # EN GDPR Privacy Policy
│       └── zasady-ochrany-osobnich-udaju/page.tsx # CS re-export of privacy-policy/page.tsx
├── components/
│   ├── Header.tsx                        # Sticky header, ResizeObserver overflow switch, sessionStorage banner
│   ├── Footer.tsx                        # Legal § 435 NOZ block, clipboard email copy, social reels (hidden on wizards)
│   ├── LanguageSwitcher.tsx              # Client locale switcher preserving localized slug parity & query string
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

`src/middleware.ts` runs on all non-static, non-API requests (configured via `matcher` excluding `api`, `_next/static`, `_next/image`, `favicon.ico`, `favicon.svg`, `images`, `fonts`).

```mermaid
flowchart TD
    Req["Incoming Request"] --> StaticCheck{"Static asset, /api, or dotted filename?"}
    StaticCheck -- Yes --> Pass["NextResponse.next"]
    StaticCheck -- No --> Decode["decodeURIComponent + strip trailing slash"]
    Decode --> CanonMap{"Matches cross-locale redirect table?"}
    CanonMap -- Yes --> R308["308 Permanent Redirect to canonical locale slug"]
    CanonMap -- No --> Diacritic{"Path === /cs/služby?"}
    Diacritic -- Yes --> Rewrite["NextResponse.rewrite to /cs/sluzby"]
    Diacritic -- No --> HasLocale{"Starts with /en or /cs?"}
    HasLocale -- Yes --> Render["NextResponse.next - Render locale route"]
    HasLocale -- No --> AcceptLang["Inspect Accept-Language header"]
    AcceptLang -->|Contains cs or sk| RedirCS["307 Redirect to /cs/..."]
    AcceptLang -->|Otherwise| RedirEN["307 Redirect to /en/..."]
```

### 3.2 Canonical Route Table & Zero-Duplication Re-Exports

All Czech route files (e.g., `src/app/[locale]/sluzby/page.tsx`) simply re-export `default` and `generateMetadata` from their English sibling (`../services/page`). This preserves clean localized URLs without duplicating JSX or metadata logic.

| Page | Canonical EN | Canonical CS | Cross-Locale / Alias Handling |
| :--- | :--- | :--- | :--- |
| Home | `/en` | `/cs` | `/` redirects via `Accept-Language` (`cs`/`sk` → `/cs`, default `/en`) |
| About | `/en/about` | `/cs/o-nas` | `/en/o-nas` → 308 `/en/about`, `/cs/about` → 308 `/cs/o-nas` |
| Services | `/en/services` | `/cs/sluzby` | `/en/sluzby` & `/en/služby` → 308 `/en/services`; `/cs/services` → 308 `/cs/sluzby`; `/cs/služby` → internal rewrite to `/cs/sluzby` |
| Contact | `/en/contact` | `/cs/kontakt` | `/en/kontakt` → 308 `/en/contact`, `/cs/contact` → 308 `/cs/kontakt` |
| Consultation | `/en/consultation` | `/cs/konzultace` | `/en/konzultace` → 308 `/en/consultation`, `/cs/consultation` → 308 `/cs/konzultace` |
| Quiz | `/en/quiz` | `/cs/kviz` | `/en/kviz` → 308 `/en/quiz`, `/cs/quiz` → 308 `/cs/kviz` |
| Privacy Policy | `/en/privacy-policy` | `/cs/zasady-ochrany-osobnich-udaju` | Cross-locale mismatches → 308 permanent redirect |

### 3.3 Client-Side Language Switching

`LanguageSwitcher.tsx` translates the current `pathname` to the target locale's canonical slug while preserving `window.location.search` (for example, switching locales on `/en/services?service=web` keeps `?service=web` intact on the Czech route).

---

## 4. Interactive State Machines & UI Patterns

### 4.1 Service Diagnostic Quiz (`src/components/QuizWizard.tsx`)

- **States:** `0` (intro) → `1..5` (questions: current situation, biggest priority, visual identity status, current content cadence, content goal) → `6` (computed recommendation).
- **Scoring Algorithm:** Each of the 21 answer codes (`A1`–`E5`) maps to one or more service buckets: `strategie`, `sprava`, `obsah`, `ugc_konzultace`, `web`, `universal`. On completion, bucket counts are sorted descending. If a single bucket holds a strict top score (`topKeys.length === 1`), it is returned; ties or empty scores fall back to `universal` (directing to `/consultation` or `/konzultace`).
- **Outcome Routing:** Specific service recommendations link to `/${locale}/${servicesSlug}?service=<serviceId>`, triggering auto-expansion in `ServicesAccordion`.
- **Privacy:** Runs 100% in React client state; answers are never posted to a backend.

### 4.2 Multi-Step Consultation Wizard (`src/components/ConsultationWizard.tsx`)

- **States:** `0` (intro) → `1..9` (validated input steps) → `10` (async submission state: `loading` | `success` | `error`).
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
- **UX Details:** Keyboard `Enter` advances single-line input steps, auto-focuses the active field after each 250ms transition, and renders a fixed `6px` bottom progress bar (`(stepIndex / 9) * 100%`). Both `Header` (minimal mode without nav/banner) and `Footer` (returns `null`) automatically strip chrome on `/consultation`, `/konzultace`, `/quiz`, and `/kviz` to reduce drop-off.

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

### 6.3 Sanitization & HTTP Security Headers

- **HTML & URL Injection Defense (`src/lib/email.ts`):** Every user-supplied string is passed through `escapeHtml()` before interpolation into HTML email templates. External links pass through `safeHref()`, which rejects any non-`http:`/`https:` scheme (blocking `javascript:` and `data:` URIs) and auto-prefixes bare domains with `https://`.
- **HTTP Headers (`next.config.js`):** Applied globally to `/(.*)`:
  - `X-Frame-Options: DENY`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`

---

## 7. SEO, Metadata & Media Delivery

- **Dynamic Sitemap (`src/app/sitemap.ts`):** Generates 14 entries (7 EN + 7 CS routes), each declaring bidirectional `alternates.languages` (`en`, `cs`) and priorities (`1.0` home, `0.9` services, `0.8` about/contact/consultation, `0.7` quiz, `0.3` privacy policy).
- **Dynamic Robots (`src/app/robots.ts`):** Permits `/` for `*`, disallows `/api/`, and references `https://aurea-socials.com/sitemap.xml`.
- **Localized Metadata:** Each page's `generateMetadata()` outputs locale-specific titles, descriptions, canonical URLs, `hreflang` (`en`, `cs`, `x-default`), OpenGraph (`cs_CZ`/`en_US`, `1200×630` card), and Twitter cards.
- **Image & Font Pipeline:** `next.config.js` enables `['image/avif', 'image/webp']`; photography is stored as `.webp` assets in `public/images/` with responsive `sizes` attributes and `priority` on above-the-fold hero imagery; custom fonts (`Juana Regular.woff2`, `ApfelGrotezk-Regular.woff2`) are self-hosted with `font-display: swap`; favicon set covers `.svg`, multi-size `.ico`, and `180×180` `apple-touch-icon.png`.

---

## 8. Automated Verification Suite

Tests run with zero external test framework dependencies via Node.js's built-in test runner:

```bash
npm test   # executes: node --test tests/*.test.mjs
```

All 7 unit tests in `tests/unit.test.mjs` verify:
1. **Rate Limiter:** Allows up to `maxRequests`, blocks the `(n+1)`th request from the same IP, and isolates separate IPs.
2. **Consultation Wizard i18n Parity:** Asserts exact 1:1 alignment of 7 `businessType` options and 7 explanatory notes across both `en` and `cs` dictionaries.
3. **Canonical Routing Map:** Verifies cross-locale and diacritic redirect mappings (`/en/kontakt`, `/cs/contact`, `/en/služby`, `/en/o-nas`, `/cs/about`).
4. **Quiz Scoring Engine:** Validates deterministic outcome selection for clear category vectors (`web`, `obsah`) and fallback behavior.
5. **Asset Integrity:** Confirms on-disk existence and non-zero byte sizes for all 22 required `.webp`, `.svg`, `.ico`, `.png`, and `.jpg` public assets.
6. **Sitemap Output:** Asserts exactly 14 bilingual entries with valid `Date` timestamps, priorities `(0, 1]`, and `en`/`cs` language alternates.
7. **Robots Policy:** Asserts wildcard allow `/`, disallow `['/api/']`, and canonical sitemap URL.

---

## 9. Showcase Components & Sanitized Patterns

To illustrate real production patterns safely without disclosing proprietary copy or assets, this repository provides:

1. **[`components/SanitizedQuizWizard.tsx`](components/SanitizedQuizWizard.tsx)** — Client-side deterministic 5-question diagnostic quiz with weighted multi-category scoring and deep-link routing.
2. **[`components/SanitizedServicesAccordion.tsx`](components/SanitizedServicesAccordion.tsx)** — Two-level expandable service catalog with URL query deep-linking (`?section=` / `?service=`) and sticky-header scroll offset handling.
3. **[`examples/sanitized-api-pattern.ts`](examples/sanitized-api-pattern.ts)** — Bounded in-memory fixed-window IP rate limiter, `escapeHtml` / `safeHref` sanitization utilities, and API inquiry payload validation.
