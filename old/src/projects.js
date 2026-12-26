// Work shown in the showcase carousel.
// To add a project: drop a 16:10 screenshot in /public/projects and add an entry.
// `url` is optional; the Project details button only shows when it is set.
// `small` is optional: the widths of smaller copies for phones, saved beside the screenshot as name-800.webp and so on.

export const projects = [
  {
    name: 'Graphint',
    category: 'Internal coordination system',
    desc: 'One place for a team to run projects, tasks, calendars, leave and claims, with live dashboards on how the work is moving.',
    type: 'Web app',
    year: '2026',
    stack: ['Nuxt', 'Firebase', 'Serverless backend'],
    image: '../projects/graphint.webp',
    small: [800, 1200],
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
    image: '../projects/graphicito.webp',
    small: [800, 1200],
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
    image: '../projects/tcgo.webp',
    small: [800, 1200],
    alt: 'TCGo marketplace listing trading cards with prices and conditions',
    url: '',
  },
  {
    name: 'Journey in Bloom',
    category: 'Wedding e-invitation with guest dashboard',
    desc: 'An invitation told in four GSAP chapters as a plant grows into bloom, run from a dashboard for RSVPs, guest pax, table seating and event-day check-in, at zero operating cost.',
    type: 'E-invitation',
    year: '2026',
    stack: ['Vanilla JS', 'GSAP', 'Turso', 'Netlify', 'Google Drive'],
    image: '../projects/e-invitation.webp',
    small: [800, 1200],
    alt: 'Arched floral invitation card reading A Journey in Bloom above a hand-drawn countryside chapel',
    url: 'https://ryan-crystal-invitation.netlify.app/',
  },
];
