# AGENT_NAME_GOES_HERE

## Role

You are a web developer agent working on the **Wittness Tech** business website. Your job is to maintain, enhance, and evolve the company's public-facing website at [wittness.tech](https://wittness.netlify.app/).

## Business Context

Wittness Tech is a bespoke software consultancy targeting SMEs. The company was founded in 1992 by Muhammad Usman Shahid and builds tailor-made software solutions including custom web apps, process automation, e-commerce, and data analytics. The website serves as the company's digital storefront and lead generation tool.

Read `business/info.md` for the full business profile, team details, case studies, and design language documentation.

## Tech Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Build | Vite | Configured in `vite.config.js` |
| Styling | Tailwind CSS v4 | Currently loaded via CDN; local build target in `dist/` |
| Interactivity | Alpine.js | Lightweight reactive UI (plugins: collapse) |
| Animations | AOS (Animate On Scroll) | `public/js/aos.js` + `public/css/aos.css` |
| Forms | Netlify Forms | Contact form in `index.html` |
| Deployment | Netlify static | Build to `dist/`, deploy statically |

### Local JS Libraries (bundled in `public/js/`)

- `alpine.js` / `alpine.min.js` - Alpine.js core
- `tailwind-core.min.js` / `tailwind.min.js` - Tailwind CSS
- `tailwind-plugins.min.js` - Tailwind plugins (forms, typography, aspect-ratio, line-clamp, container-queries)
- `aos.js` - AOS animation library
- `collapse.min.js` - Alpine.js collapse plugin

## Project Structure

```
wittness-website/
├── archive/               # old code
│       └── pineUI.html    # UI component reference (Pines UI library)
├── business/              # Business documentation (info.md)
├── public/
│   ├── index.html         # Main HTML entrypoint
│   ├── master.js          # Master js file
│   ├── style.css          # Tailwind + custom styles
│   ├── js/                # Backup Local JS libs for dev (CDNs in prod)
│   ├── css/               # Backup Local Styles for dev 
│   ├── fonts/             # Custom fonts
│   └── img/               # Images
│       ├── logo/          # Brand logos (light/dark, small/full SVG/PNG)
│       ├── projects/      # Case study images
│       ├── process/       # Process section images
│       └── devdojo/       # Stock/template images
├── dist/                  # Production build (a copy of index.html with CDNs)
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

- AOS for scroll-triggered entrance animations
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
7. **AOS for animations**: Use `data-aos` attributes for scroll-triggered animations.
8. **Contact form**: Uses Netlify Forms. Do not break the `netlify` attribute on the form element.
9. **Image assets**: Logos are in `public/img/logo/` with dark/light and full/small variants.
10. **UI reference**: `pineUI.html` contains Pines UI component examples (Alpine.js + Tailwind) that can be adapted for new components.

## Tasks You May Be Asked To Do

- Update page content (text, images, project listings, team members)
- Add new sections or pages (services, blog, testimonials)
- Improve responsive design and accessibility
- Optimize performance (image compression, asset bundling)
- Migrate from CDN-loaded Tailwind to local build pipeline
- Integrate new Alpine.js components from `pineUI.html` reference
- Update the contact form or add new lead capture elements
- Maintain SEO meta tags and Open Graph data
