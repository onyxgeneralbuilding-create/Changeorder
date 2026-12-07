// Website leads: the "Free Estimate" form on onyxgeneralbuilding.com posts here.
// Each request becomes a Customer marked source: 'website', the owner gets an
// email alert, and the customer gets a short confirmation if they gave an email.
// Public endpoint (no login), so it is guarded by an origin allow-list, a
// honeypot field, a minimum fill time and a per-IP rate limit.
const store = require('./store');
const notify = require('./notify');

// Sites allowed to send leads. LEAD_ORIGINS (comma-separated) adds more.
const ORIGINS = new Set([
  'https://onyxgeneralbuilding.com',
  'https://www.onyxgeneralbuilding.com',
  'https://onyx-general-building.onyxgeneralbuilding.workers.dev',
  ...String(process.env.LEAD_ORIGINS || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean),
]);
const DEFAULT_SITE = 'https://onyxgeneralbuilding.com';
const MIN_FILL_MS = 3000; // faster than this is a bot
const LIMIT = 10; // requests per IP per hour
const hits = new Map(); // ip -> [timestamps]

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const digits = (s) => s.replace(/\D/g, '');
function fmtPhone(s) {
  const d = digits(s).replace(/^1(?=\d{10}$)/, '');
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : s;
}
const VISIT = { weekday: 'Weekday', sunday: 'Sunday', either: 'Weekday or Sunday' };
const TIME = { morning: 'morning', afternoon: 'afternoon', any: 'any time' };

function originOf(req) {
  const o = req.get('origin');
  if (o) return o.replace(/\/$/, '');
  try { return new URL(req.get('referer') || '').origin; } catch { return ''; }
}

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60 * 60 * 1000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear(); // keep memory bounded
  return list.length > LIMIT;
}

function readLead(body) {
  return {
    name: clean(body.name, 100),
    phone: clean(body.phone, 30),
    email: clean(body.email, 120),
    address: clean(body.address, 150),
    city: clean(body.city, 100),
    visitDay: VISIT[clean(body.visitDay, 20)] ? clean(body.visitDay, 20) : '',
    visitTime: TIME[clean(body.visitTime, 20)] ? clean(body.visitTime, 20) : '',
    details: clean(body.details, 2000),
    page: clean(body.page, 300),
  };
}

// A real US number: 10 digits, or 11 starting with 1.
const validPhone = (p) => { const d = digits(p); return d.length === 10 || (d.length === 11 && d[0] === '1'); };

function validate(l) {
  if (l.name.length < 2) return 'Please enter your name.';
  if (!validPhone(l.phone)) return 'Please enter a phone number we can call, including area code.';
  if (l.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(l.email)) return 'That email address doesn’t look right.';
  return null;
}

// Spam: links or link code anywhere in the request (real homeowners almost never send them).
const LINKY = /(https?:\/\/|www\.|<\s*\/?\s*a\b|href\s*=|\[url|\.(top|xyz|click|shop|online|site|icu|buzz)\b)/i;
function looksLikeSpam(l) {
  return [l.name, l.address, l.city, l.details].some((v) => LINKY.test(v)) || /\d{3,}/.test(l.name);
}

// The owner's block list (Settings → Blocked website senders): emails, @domains, phone numbers or words.
function blockedBy(l, list = []) {
  const email = l.email.toLowerCase();
  const phone = digits(l.phone).replace(/^1(?=\d{10}$)/, '');
  const text = [l.name, l.address, l.city, l.details, l.email].join(' ').toLowerCase();
  return list.find((raw) => {
    const e = String(raw).trim().toLowerCase();
    if (!e) return false;
    if (e.startsWith('@')) return email.endsWith(e);
    if (e.includes('@')) return email === e;
    const d = digits(e);
    if (d.length >= 7 && d.length === e.replace(/[\s()+.-]/g, '').length) return phone === d.replace(/^1(?=\d{10}$)/, '');
    return text.includes(e);
  });
}

// Outside the service area: another state, or a zip code that isn't Californian (90000–96199).
const STATES = { AL: 'alabama', AK: 'alaska', AZ: 'arizona', AR: 'arkansas', CO: 'colorado', CT: 'connecticut', DE: 'delaware', FL: 'florida', GA: 'georgia', HI: 'hawaii', ID: 'idaho', IL: 'illinois', IN: 'indiana', IA: 'iowa', KS: 'kansas', KY: 'kentucky', LA: 'louisiana', ME: 'maine', MD: 'maryland', MA: 'massachusetts', MI: 'michigan', MN: 'minnesota', MS: 'mississippi', MO: 'missouri', MT: 'montana', NE: 'nebraska', NV: 'nevada', NH: 'new hampshire', NJ: 'new jersey', NM: 'new mexico', NY: 'new york', NC: 'north carolina', ND: 'north dakota', OH: 'ohio', OK: 'oklahoma', OR: 'oregon', PA: 'pennsylvania', RI: 'rhode island', SC: 'south carolina', SD: 'south dakota', TN: 'tennessee', TX: 'texas', UT: 'utah', VT: 'vermont', VA: 'virginia', WA: 'washington', WV: 'west virginia', WI: 'wisconsin', WY: 'wyoming' };
function outOfArea(l) {
  const where = `${l.address}, ${l.city}`;
  const zips = (where.match(/\b\d{5}\b/g) || []).map(Number);
  if (zips.length && !zips.some((z) => z >= 90000 && z <= 96199)) return 'Project address is outside California';
  const code = Object.keys(STATES).find((s) => new RegExp(`,\\s*${s}(\\s+\\d{5})?\\b(?!-)`).test(where));
  if (code && code !== 'LA') return `Project address is in ${STATES[code].replace(/\b\w/g, (c) => c.toUpperCase())}`;
  const name = Object.values(STATES).find((s) => new RegExp(`\\b${s}\\b`, 'i').test(where) && !(s === 'washington' && /(washington (blvd|ave|avenue|st|street|pl|way|dr))|((mt\.?|mount) washington)/i.test(where)));
  if (name) return `Project address is in ${name.replace(/\b\w/g, (c) => c.toUpperCase())}`;
  return '';
}

// Sales pitches and well-known contractor scams.
const PITCH = [/\bwe specialize\b/i, /\byour team could\b/i, /\bextra (drafting )?capacity\b/i, /\bdrafting (services|support|capacity)\b/i, /\bpermit[- ]ready plans\b/i, /\b(seo|search engine|google ranking|rank (higher|on google)|backlinks?)\b/i, /\b(lead generation|more leads|qualified leads|exclusive leads)\b/i, /\b(web ?site (design|redesign)|digital marketing|marketing (agency|services))\b/i, /\b(virtual assistant|outsourc\w*|staffing|bookkeeping services)\b/i, /\b(business (loan|funding)|merchant cash|working capital)\b/i, /\bpartner(ship)? with (you|your)\b/i, /\bfolder (containing|with) (our )?(design|plans|sketch)/i, /\b(design concepts|sketches, and layout)\b/i, /\bour (team|company|agency) (can|will) help (you|your)\b/i];
const pitchHit = (l) => (PITCH.some((re) => re.test(`${l.name} ${l.details}`)) ? 'Looks like a sales pitch or a known scam' : '');

function pacificNow() {
  return new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles', dateStyle: 'medium', timeStyle: 'short' });
}

function visitText(l) {
  if (!l.visitDay && !l.visitTime) return '';
  return [l.visitDay ? VISIT[l.visitDay] : 'Any day', l.visitTime ? TIME[l.visitTime] : ''].filter(Boolean).join(', ');
}

module.exports = function leadRoutes(app, { company, appUrl, canSeeCustomer, setFlash, requireOwner }) {
  const cors = (req, res) => {
    const o = originOf(req);
    if (ORIGINS.has(o)) {
      res.set('Access-Control-Allow-Origin', o);
      res.set('Vary', 'Origin');
      res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Content-Type, Accept');
    }
    return o;
  };

  app.options('/api/leads', (req, res) => { cors(req, res); res.sendStatus(204); });

  // Public Google rating + review count for the website (uses the 6-hour cache in reviews.js).
  app.get('/api/rating', async (req, res) => {
    cors(req, res);
    res.set('Cache-Control', 'public, max-age=900');
    const rv = await require('./reviews').getReviews().catch(() => ({ configured: false }));
    if (!rv.configured || typeof rv.rating !== 'number' || !rv.count) return res.json({ ok: false });
    res.json({ ok: true, rating: Math.round(rv.rating * 10) / 10, count: rv.count });
  });

  app.post('/api/leads', require('express').json({ limit: '20kb' }), async (req, res) => {
    const origin = cors(req, res);
    const wantsJson = (req.get('accept') || '').includes('application/json');
    const site = ORIGINS.has(origin) ? origin : DEFAULT_SITE;
    const done = () => (wantsJson ? res.json({ ok: true }) : res.redirect(303, `${site}/thank-you/`));
    const fail = (status, error) => (wantsJson ? res.status(status).json({ ok: false, error }) : res.redirect(303, `${site}/free-estimate/?error=${encodeURIComponent(error)}`));

    if (!ORIGINS.has(origin)) return fail(403, 'This form can only be sent from our website.');
    if (rateLimited(req.ip)) return fail(429, 'Too many requests. Please call or text us instead.');

    const b = req.body || {};
    // Bots: a filled honeypot or an instant submit get a fake "thanks" and are dropped.
    const started = Number(b.t) || 0;
    if (clean(b.website, 200) || (started && Date.now() - started < MIN_FILL_MS)) {
      console.log('Lead dropped (bot check)');
      return done();
    }

    const l = readLead(b);
    const err = validate(l);
    if (err) return fail(400, err);

    // Spam and blocked senders get the normal "thanks" page but are thrown away: no customer, no emails.
    const hit = blockedBy(l, store.getSettings().blockedLeads);
    if (hit || looksLikeSpam(l)) {
      console.log(`Lead dropped (${hit ? 'blocked sender' : 'spam filter'})`);
      return done();
    }

    // Out-of-area, sales pitches and (if the AI key is set) anything Claude judges not a real customer
    // go to the Spam folder in Customers: saved, but no alert or confirmation email.
    const ai = outOfArea(l) || pitchHit(l) ? null : await require('./ai').classifyLead(l);
    const spamReason = outOfArea(l) || pitchHit(l) || (ai && ai.spam ? `AI check: ${ai.reason || 'not a real customer request'}` : '');

    // Same phone sent again within 10 minutes (double tap): don't make a duplicate.
    const recent = store.listCustomers().find((c) => c.source === 'website' && digits(c.ownerPhone || '') === digits(l.phone)
      && Date.now() - new Date(c.createdAt).getTime() < 10 * 60 * 1000);
    if (recent) return done();

    const when = pacificNow();
    const visit = visitText(l);
    const notes = [
      `Free estimate request from the website (${when}).`,
      visit && `Best time to visit: ${visit}.`,
      l.details && `Project details: ${l.details}`,
      l.page && `Sent from: ${l.page}`,
    ].filter(Boolean).join('\n');

    const c = store.createCustomer({
      ownerName: l.name, owner2Name: '',
      ownerAddress: l.address, ownerCityStateZip: l.city,
      ownerPhone: fmtPhone(l.phone), ownerEmail: l.email,
      workAddress: '', workCityStateZip: '',
      notes, source: 'website', leadStatus: spamReason ? 'spam' : 'new', ...(spamReason ? { spamReason } : {}),
    });
    if (spamReason) {
      console.log(`Website lead sent to Spam (${spamReason}): customer ${c.id}`);
      return done();
    }
    console.log(`New website lead: customer ${c.id}`);

    // Emails never block the visitor's thank-you page.
    const link = `${appUrl}/customers/${c.id}`;
    const owner = process.env.NOTIFY_EMAIL || company.email;
    if (notify.emailConfigured()) {
      notify.sendEmail({
        to: owner,
        replyTo: l.email || undefined,
        subject: `New estimate request: ${l.name}, ${fmtPhone(l.phone)}`,
        text: [
          'New free estimate request from the website.',
          '',
          `Name: ${l.name}`,
          `Phone: ${fmtPhone(l.phone)}`,
          l.email && `Email: ${l.email}`,
          (l.address || l.city) && `Project address: ${[l.address, l.city].filter(Boolean).join(', ')}`,
          visit && `Best time to visit: ${visit}`,
          l.details && `\nProject details:\n${l.details}`,
          `\nOpen in the CRM: ${link}`,
        ].filter((x, i) => i === 1 || Boolean(x)).join('\n'),
      }).catch((e) => console.error('Lead alert email failed:', e.message));

      if (l.email) {
        notify.sendEmail({
          to: l.email,
          replyTo: owner,
          subject: 'Your free estimate request to Onyx General Building',
          text: [
            `Hi ${l.name.split(' ')[0]},`, '',
            'Thanks for asking us for a free estimate. We got your request and will call you to set up a time to see your project.', '',
            'We do in-home estimates Monday to Friday, 8 AM to 5 PM, and on Sundays, 8 AM to 5 PM.', '',
            `Questions in the meantime? Call or text us at ${company.phone}.`, '',
            company.name, `CSLB License #${company.license}`,
          ].join('\n'),
        }).catch((e) => console.error('Lead confirmation email failed:', e.message));
      }
    } else {
      console.warn('Lead saved, but email is not set up, so no alert was sent.');
    }
    return done();
  });

  // "Block & delete": block this lead's email and phone for good, and remove the lead.
  app.post('/customers/:id/block', (req, res) => {
    if (!req.user) return res.redirect('/login');
    const c = store.getCustomer(req.params.id);
    if (!c || c.source !== 'website' || !canSeeCustomer(req, c)) return res.redirect('/customers');
    const list = [...(store.getSettings().blockedLeads || [])];
    [c.ownerEmail, digits(c.ownerPhone || '').length >= 10 ? c.ownerPhone : ''].filter(Boolean).forEach((v) => {
      if (!list.some((x) => x.toLowerCase() === v.toLowerCase())) list.push(v);
    });
    store.updateSettings({ blockedLeads: list });
    store.deleteCustomer(c.id);
    setFlash(req, `${c.ownerName || 'That sender'} is blocked and deleted. Future requests from ${[c.ownerEmail, c.ownerPhone].filter(Boolean).join(' or ') || 'them'} are thrown away.`);
    res.redirect('/customers');
  });

  // Settings → Blocked website senders: add or remove entries.
  app.post('/settings/blocked', requireOwner, (req, res) => {
    const v = clean(req.body.entry, 120);
    const list = [...(store.getSettings().blockedLeads || [])];
    if (v && !list.some((x) => x.toLowerCase() === v.toLowerCase())) list.push(v);
    store.updateSettings({ blockedLeads: list });
    if (v) setFlash(req, `Blocked: ${v}`);
    res.redirect('/settings#blocked');
  });
  app.post('/settings/blocked/remove', requireOwner, (req, res) => {
    const v = String(req.body.entry || '');
    store.updateSettings({ blockedLeads: (store.getSettings().blockedLeads || []).filter((x) => x !== v) });
    setFlash(req, `Unblocked: ${v}`);
    res.redirect('/settings#blocked');
  });

  // Spam folder: "Not spam" moves a lead back to the normal list as a new lead.
  app.post('/customers/:id/not-spam', (req, res) => {
    if (!req.user) return res.redirect('/login');
    const c = store.getCustomer(req.params.id);
    if (c && c.source === 'website' && canSeeCustomer(req, c)) {
      store.updateCustomer(c.id, { leadStatus: 'new', spamReason: '' });
      setFlash(req, `${c.ownerName} moved out of Spam.`);
    }
    res.redirect(`/customers/${req.params.id}`);
  });

  // Owner/member marks a website lead as contacted (clears the "New" badge).
  app.post('/customers/:id/contacted', (req, res) => {
    if (!req.user) return res.redirect('/login');
    const c = store.getCustomer(req.params.id);
    if (c && c.source === 'website' && canSeeCustomer(req, c)) store.updateCustomer(c.id, { leadStatus: 'contacted' });
    res.redirect(`/customers/${req.params.id}`);
  });
};
