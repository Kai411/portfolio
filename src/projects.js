// Work shown in the showcase carousel.
// To add a project: drop a 16:10 screenshot in /public/projects and add an entry.
// `url` is optional; the Project details button only shows when it is set.

export const projects = [
  {
    name: 'Graphint',
    category: 'Internal coordination system',
    desc: 'One place for a team to run projects, tasks, calendars, leave and claims, with live dashboards on how the work is moving.',
    type: 'Web app',
    year: '2026',
    stack: ['Nuxt', 'Firebase', 'Serverless backend'],
    image: './projects/graphint.webp',
    alt: 'Graphint dashboard showing team stats, assigned tasks and a calendar',
    url: '',
  },
  {
    name: 'Graphicito',
    category: 'Landing page',
    desc: 'A landing page for an app studio, made to say what they build and who trusts them within the first screen.',
    type: 'Landing page',
    year: '2025',
    stack: ['Nuxt', 'Supabase'],
    image: './projects/graphicito.webp',
    alt: 'Graphicito landing page hero on a dark background',
    url: '',
  },
  {
    name: 'TCGo',
    category: 'Marketplace for trading card games in Malaysia',
    desc: 'A marketplace where Malaysian collectors buy, sell and auction cards, with buyer protection and market data processed automatically.',
    type: 'Marketplace',
    year: '2026',
    stack: ['Nuxt', 'Firebase', 'Supabase', 'Turso', 'Serverless backend'],
    image: './projects/tcgo.webp',
    alt: 'TCGo marketplace listing trading cards with prices and conditions',
    url: '',
  },
];
