// Work shown in the project tiles, in order. Up to six.
// To add a project: drop a landscape screenshot (16:10 works best) in /public/projects and add an entry.
// `size` is the screenshot's width and height. `url` is optional; the live site button only shows when it is set.
// `result` is optional: a real figure and what it counts. It takes the place of the year as the big number.
// `status` is optional: a short note shown under the type, for work that is not live yet.
// `small` is optional: the widths of smaller copies for phones, saved beside the screenshot as name-800.webp and so on.

export const projects = [
  {
    name: 'Graphint',
    line: 'An internal system where a team runs its projects, tasks, calendars, leave and claims.',
    job: 'Give a team one place to run projects, tasks, calendars, leave and claims.',
    built: 'An internal coordination system with live dashboards on how the work is moving.',
    type: 'Web app',
    year: '2026',
    result: { figure: '100+', text: 'tasks handled in 60 days, across 17 projects' },
    stack: ['Nuxt', 'Firebase', 'Serverless backend'],
    image: './projects/graphint.webp',
    small: [800, 1200],
    size: [1600, 1000],
    alt: 'Graphint dashboard showing team stats, assigned tasks and a calendar',
    url: '',
  },
  {
    name: 'Graphicito',
    line: 'A landing page for an app studio that makes its case within the first screen.',
    job: 'Say what the studio builds, and who trusts them, within the first screen.',
    built: 'A landing page that opens on one clear line, with the studio’s clients right below it.',
    type: 'Landing page',
    year: '2025',
    stack: ['Nuxt', 'Supabase'],
    image: './projects/graphicito.webp',
    small: [800, 1200],
    size: [1600, 825],
    alt: 'Graphicito landing page hero on a dark background',
    url: '',
  },
  {
    name: 'TCGo',
    line: 'A marketplace where Malaysian collectors buy, sell and auction trading cards.',
    job: 'Give Malaysian collectors one place to buy, sell and auction trading cards.',
    built: 'A marketplace with auctions, buyer protection and market data that is processed automatically.',
    type: 'Marketplace',
    year: '2026',
    status: 'Not launched to the public yet',
    stack: ['Nuxt', 'Firebase', 'Supabase', 'Turso', 'Serverless backend'],
    image: './projects/tcgo.webp',
    small: [800, 1200],
    size: [1600, 1000],
    alt: 'TCGo marketplace listing trading cards with prices and conditions',
    url: '',
  },
  {
    name: 'Journey in Bloom',
    line: 'A wedding invitation told in four chapters, with a dashboard behind it for the guest list.',
    job: 'Invite the guests, track their replies and run the day, at zero operating cost.',
    built: 'An animated invitation in four chapters, plus a dashboard for RSVPs, guest pax, table seating and event-day check-in.',
    type: 'E-invitation',
    year: '2026',
    // Result pending: add `result` here once Kai has the figures.
    stack: ['Vanilla JS', 'GSAP', 'Turso', 'Netlify', 'Google Drive'],
    image: './projects/e-invitation.webp',
    small: [800, 1200],
    size: [1600, 1000],
    alt: 'Arched floral invitation card reading A Journey in Bloom above a hand-drawn countryside chapel',
    url: 'https://ryan-crystal-invitation.netlify.app/',
  },
];
