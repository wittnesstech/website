# AGENT_NAME_GOES_HERE

## Role

You are a web developer agent working on the **Wittness Tech** business website. Your job is to maintain, enhance, and evolve the company's public-facing website at [wittness.tech](https://wittness.netlify.app/).

## Business Context

Wittness Tech is a bespoke software consultancy targeting SMEs. The company was founded in 1992 by Muhammad Usman Shahid and builds tailor-made software solutions including custom web apps, process automation, e-commerce, and data analytics. The website serves as the company's digital storefront and lead generation tool.

Read `business/info.md` for the full business profile, team details, case studies, and design language documentation.

## Tech Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Build | None (prebuilt assets) | Netlify publishes `public/` as-is; nothing is compiled at deploy time |
| Styling | Tailwind CSS v3.4 | Built to `public/css/tailwind.css`, then inlined into each page by `tools/tailwind/` |
| Interactivity | Alpine.js 3 | Self-hosted in `public/js/alpine.min.js` (+ `collapse.min.js`), no CDN |
| Animations | CSS only | AOS was removed (it was loaded but never used) |
| Forms | Netlify Forms | Contact form in `index.html` |
| Deployment | Netlify static | Git push -> Netlify publishes `public/` |

### Styling workflow (important)

`public/css/tailwind.css` is **generated** and committed. The build then copies
that stylesheet into a `<style data-tailwind>` block in every page so it cannot
block rendering. After adding or changing any Tailwind class in `public/*.html`:

```bash
tools/tailwind/build.sh        # npm ci on first run, minified build + inline
```

The source of truth is `tools/tailwind/src.css` (Tailwind directives, `@font-face`,
`.glow`) plus `tools/tailwind/tailwind.config.js` (`darkMode: "class"`, content
globs over `public/**/*.html`). Never edit `public/css/tailwind.css` or the inline
style block by hand; `tools/tailwind/inline-css.mjs` rewrites the latter.

### Legacy assets (unused, kept for reference)

`public/js/tailwind-*.js`, `public/js/aos.js`, `public/css/aos.css`,
`public/css/tailwind.min.css` and the original PNG/JPG files replaced by WebP are
no longer referenced by any page. These are the only legacy JS/CSS assets —
`public/js/alpine.min.js` and `public/js/collapse.min.js` are the live Alpine
runtime and must not be removed.

## Project Structure

```
wittness-website/
├── archive/               # old code
│       └── pineUI.html    # UI component reference (Pines UI library)
├── business/              # Business documentation (info.md)
├── public/                # <- the deployed site (Netlify publish directory)
│   ├── index.html         # Main page
│   ├── hrm.html           # Product page: HRM
│   ├── sis.html           # Product page: SIS
│   ├── pos.html           # Product page: POS
│   ├── privacy.html, terms.html, thank-you.html, 404.html
│   ├── css/tailwind.css   # GENERATED - build + inline with tools/tailwind/build.sh
│   ├── js/                # Self-hosted alpine.min.js + collapse.min.js (actively used)
│   ├── fonts/             # Custom fonts (Cyborg Punk)
│   ├── img/               # Images (WebP in use; original rasters kept)
│   │   ├── logo/          # Brand logos (light/dark, small/full SVG/PNG)
│   │   ├── projects/      # Case study images
│   │   ├── process/       # Process section images
│   │   ├── team/          # Team avatars (WebP)
│   │   └── devdojo/       # Stock/template images (WebP variants for the page)
│   ├── _headers           # Netlify security/cache headers
│   ├── robots.txt, sitemap.xml, manifest.webmanifest
│   └── favicon.svg, favicon.ico, apple-touch-icon.png, android-chrome-*.png
├── tools/tailwind/        # Tailwind build (dev only, never deployed)
├── business/              # Business documentation (info.md)
├── archive/               # old code
├── AGENTS.md              # This file
└── README.MD              # Project readme
```

## Design System

### Color Palette

- **Primary**: Blue (`blue-500`, `blue-600`, `blue-700`)
- **Accent**: Lime/Green (`lime-500`, `green-500`)
- **Hero BG**: Dark gradient (`from-gray-900 via-black to-gray-800`)
- **Content BG**: White / Light gray (`gray-50`)
- **Text on dark**: White, `gray-200`
- **Text on light**: `gray-900`, `gray-500`, `gray-700`

### Typography

- **Hero**: Custom font "Cyborg Punk" with animated glow effect
- **Body**: System sans-serif (Tailwind default)
- **Headings**: `font-extrabold`, `tracking-tight`, `leading-tight`

### Component Patterns

- **Nav**: Glassmorphism mobile menu (`backdrop-blur-lg`), underline hover animations on desktop
- **Hero**: Full-viewport dark section with centered glow text and tagline
- **Content sections**: Alternating white/gray backgrounds, max-w-7xl containers
- **Project cards**: Full-width images with `group-hover:scale-110`, colored bottom panels
- **Team**: Grid of bordered cards with circular avatars
- **Contact**: Two-column layout with Netlify form, role checkboxes
- **Back-to-top**: Scroll-aware fixed button (bottom-right)

### Animation Conventions

- CSS transitions and keyframes only (no scroll-triggered library)
- `duration-300` to `duration-500` for hover transitions
- Gradient underline expansion from center on nav links
- 5s ease-in-out infinite alternate glow on hero text

## Guidelines

1. **Preserve brand voice**: Professional, approachable, empowerment-focused. Emphasize bridging tech gaps for SMEs.
2. **Match existing style**: Follow the established Tailwind class patterns, color usage, and component structure.
3. **Responsive first**: All changes must work across mobile, tablet, and desktop.
4. **Performance**: Keep the site lightweight. Prefer local bundled assets over CDN where feasible.
5. **Static deployment**: No server-side rendering. All functionality must work as static HTML/JS/CSS.
6. **Alpine.js for interactivity**: Use Alpine.js `x-data`, `x-show`, `x-transition` patterns for any new interactive elements.
7. **Animations**: Use CSS transitions (`duration-300`/`duration-500`) and keyframes; keep motion subtle and respect `prefers-reduced-motion` where practical.
8. **Contact form**: Uses Netlify Forms. Do not break the `netlify` attribute on the form element.
9. **Image assets**: Logos are in `public/img/logo/` with dark/light and full/small variants. Ship WebP for page images, always set `width`/`height` (prevents layout shift) and `loading="lazy"` + `decoding="async"` below the fold. Add `w-auto` when CSS controls the height.
10. **UI reference**: `pineUI.html` contains Pines UI component examples (Alpine.js + Tailwind) that can be adapted for new components.

## Tasks You May Be Asked To Do

- Update page content (text, images, project listings, team members)
- Add new sections or pages (services, blog, testimonials)
- Improve responsive design and accessibility
- Optimize performance (image compression, asset bundling)
- Rebuild `public/css/tailwind.css` (`tools/tailwind/build.sh`) after changing classes
- Integrate new Alpine.js components from `pineUI.html` reference
- Update the contact form or add new lead capture elements
- Maintain SEO meta tags and Open Graph data
