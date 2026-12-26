# Kai, portfolio

Personal portfolio site for Kai, web developer (web apps, web design, architecture, databases).

Ten flat tiles that never leave the screen. Every section is the same ten tiles in a new plan, and scrolling moves them from one plan to the next. Three neutrals and one blue; any other colour comes from a project's own screenshot.

## Stack

- [Vite](https://vite.dev) with plain HTML, CSS and JavaScript, no runtime libraries (GSAP is used only by `/old`)
- Font: Host Grotesk, served from `src/fonts` (Latin only)
- Deploys on Netlify from `main` (see `netlify.toml`)

## Run it

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
```

## Content

- **Projects:** `src/projects.js`, up to six. Landscape screenshots (16:10 works best) live in `public/projects/`. For phones, save copies 800 and 1200 pixels wide beside each one (`name-800.webp`, `name-1200.webp`) and list the widths in `small`. Add a `url` to show the live site button, a `result` to lead with a real figure instead of the year, and a `status` for work that is not live yet. The scroll length adjusts to the number of projects.
- **Everything else:** `index.html`. Each `.t` is one tile; each `.c` inside it is what that tile shows in one section.
- **Article:** the zoom-out section between Architecture and Process. Its line and text are in `index.html` (`.story`), and `src/article.js` sets them. The type size adjusts to the length; paragraphs marked `data-more` are left out on small screens.
- **Portrait:** `public/portrait.webp` (4:5).
- **Contact:** email and LinkedIn are in the last section. GitHub is hidden for now; add it next to LinkedIn.

The parts in the Architecture section are an example system, labelled that way on the page.

## Motion

In `src/tiles.js`, unless it says otherwise:

- `plan(s)`: where the ten tiles sit in scene `s`, on a grid 12 across and 8 down. The first value of each pair is the phone layout.
- `tint(s)`: the colour of each tile in scene `s`.
- `HOLD` and `MOVE`: how long each scene holds and how long each move takes, in screens of scroll.
- `src/article.js`: the zoom, the censored words and the way the article leaves. `draw(z, up)` takes how far the zoom has come and how far the text has left.
- `SYSTEM` and `JOIN`: the example system in Architecture, and the order its parts join in. `pieces`: the small working pieces in the hero.

With reduced motion turned on, the tiles follow the scroll directly, nothing plays by itself, and the article is shown whole and only fades.

## The original design

The first version of the site (dither, GSAP and ASCII scenes) is kept at `/old`. It lives in `old/` with its own copy of the projects and text, so edits to the current site do not change it. It shares the screenshots and portrait in `public/`, and it is the only page that uses GSAP.

## Speed

Two scripts time the built site as a mid-range phone (`npm run build` first):

```bash
node perf/frames.mjs dist               # frame times while scrolling, 4x slower CPU (add --page /old/)
perf/lighthouse.sh http://localhost:4173/  # Lighthouse mobile, median of 5, with npm run preview running
```

`frames.mjs` needs [Playwright](https://playwright.dev) with Chromium.
