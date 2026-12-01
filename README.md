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

## Replace the placeholders

Everything still to fill in is marked `data-placeholder` in `index.html` or `placeholder: true` in `src/projects.js`.

- **Projects:** edit `src/projects.js`. Put screenshots (16:10, e.g. 1280x800) in `public/projects/` and set `placeholder: false` so the label disappears.
- **Portrait:** replace `public/portrait-placeholder.svg` with a photo. It gets dithered automatically.
- **About text, stack, city and time zone:** in `index.html`.
- **Contact:** set the `Email Kai`, GitHub and LinkedIn links in the contact section.

## Motion

- Load: the database resolves from scattered pixels, then the wordmark rises.
- Hero scroll: the database's disks split apart and the light turns (scrubbed).
- Headings decode once with a short scramble.
- The intro statement lights up line by line as you read.
- Work: drag, swipe, arrow keys or buttons. The centred card develops from dither into the real screenshot.
- The about portrait develops through the dither steps as it scrolls in.
- The contact block's dither horizon rises with the scroll.

Smooth scrolling runs only on mouse and trackpad devices. With reduced motion turned on, everything shows in its finished state.
