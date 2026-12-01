# Kai, portfolio

Personal portfolio site for Kai, web developer (web apps, web design, architecture, databases).

Light, flat design with one loud idea: 1-bit ordered dither in a single electric blue. The hero is a live dithered database drawn on canvas, and the work showcase is a curved carousel where side projects fall back to dithered pixels.

## Stack

- [Vite](https://vite.dev) with plain HTML, CSS and JavaScript
- [GSAP](https://gsap.com) 3.15: ScrollTrigger, ScrollSmoother, SplitText, ScrambleText, Draggable
- Fonts: Archivo and IBM Plex Mono (Google Fonts)
- Deploys on Netlify from `main` (see `netlify.toml`)

## Run it

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
```

## Content

- **Projects:** `src/projects.js`. Screenshots (16:10 works best) live in `public/projects/`. Add a `url` to show the Project details button.
- **Portrait:** `public/portrait.webp` (4:5). Any photo gets dithered automatically as it scrolls in.
- **Contact:** email and LinkedIn are in the contact section. GitHub is hidden for now; add it next to LinkedIn.

## Motion

- Load: the database resolves from scattered pixels, then the wordmark rises.
- Hero scroll: the database's disks split apart and the light turns (scrubbed).
- Headings decode once with a short scramble.
- The intro statement lights up line by line as you read.
- Work: drag, swipe, arrow keys or buttons. The centred card develops from dither into the real screenshot.
- The about portrait develops through the dither steps as it scrolls in.
- The contact block's dither horizon rises with the scroll.

Smooth scrolling runs only on mouse and trackpad devices. With reduced motion turned on, everything shows in its finished state.
