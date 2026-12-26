import { defineConfig } from 'vite';

// Puts each page's stylesheet inside the page, so the first paint does not wait for a second request.
const inlineStyles = {
  name: 'inline-styles',
  enforce: 'post',
  generateBundle(_, bundle) {
    for (const page of Object.values(bundle)) {
      if (!page.fileName.endsWith('.html')) continue;
      page.source = String(page.source).replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (tag, href) => {
        const file = href.replace(/^(\.\.?\/)+/, ''),
          sheet = bundle[file];
        if (!sheet) return tag;
        // Fonts are addressed from the stylesheet's folder. From the page they sit where the stylesheet did.
        const css = String(sheet.source).replace(/url\((['"]?)\.\//g, `url($1${href.slice(0, href.lastIndexOf('/') + 1)}`);
        delete bundle[file];
        return `<style>${css}</style>`;
      });
    }
  },
};

export default defineConfig({
  base: './',
  plugins: [inlineStyles],
  build: {
    // Every browser that runs this site can preload modules by itself.
    modulePreload: { polyfill: false },
    rollupOptions: {
      // The current site, and the original design kept at /old.
      input: { main: 'index.html', old: 'old/index.html' },
    },
  },
});
