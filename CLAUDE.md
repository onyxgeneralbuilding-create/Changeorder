# Onyx Contracts Hub: notes for future sessions

A web app for **Onyx General Building, Inc.**, a California general contractor.

It creates two kinds of documents:
- **Home Improvement Contracts**, numbered HIC-1001 and up.
- **Change Orders**, numbered 1001 and up.

It emails them to customers. The signing link can also be copied and shared by hand. Customers sign on their phone, and the signed PDF is emailed to both sides.

The owner works mostly from an **iPad in Safari** and is not a developer. Explain steps click by click, in plain language.

## Company (config/company.json)
- Onyx General Building, Inc. · 17715 Chatsworth St, Unit 205, Granada Hills, CA 91344
- Phone (818) 405-8515 · onyxgeneralbuilding@gmail.com
- CSLB License #1144758, which expires **2027-10-31**.
- **Insurance**, from the ACORD certificate in `assets/insurance-certificate.pdf`:
  - The agent is Progressive United Insurance Agency, (818) 908-1111.
  - **General liability:** Spinnaker Insurance Company, policy HBW5251752XB1, expires **2027-10-24**.
  - **Workers' comp:** NorGUARD Insurance Company, policy ONWC729176, expires **2027-01-26**.
- When the owner sends a new certificate: replace the PDF and update the dates in `company.json`.

## Stack
- Node 22 and Express, server-rendered HTML in `lib/views.js`, no front-end framework.
- Data is a JSON file store (`lib/store.js`). `DATA_DIR` sets its location; on Render that's `/var/data` on a persistent disk.
- PDFs are built with pdfkit, using Inter Tight fonts from `assets/fonts` under the OFL license. Lato is no longer used.
- Email goes through Gmail SMTP with an App Password (`lib/notify.js`).
- **No texting at all.** The owner decided against Twilio and also against the "Text it from my phone" link, and both were removed. Documents go by email; the detail page also has a **Copy** button for the signing link.
- Google reviews tile (`lib/reviews.js`) uses the Places API (New) with `GOOGLE_PLACES_API_KEY` (an env var) and a Place ID entered in Settings. It's cached for 6 hours and keeps one snapshot per day to show monthly and yearly gains. It was connected in November 2026 with the key restricted to Places API (New), and showed 5.0 stars and 7 reviews.
- **Address autocomplete:** `public/address.js` with `lib/routes-places.js` uses Places API (New) Autocomplete and Place Details through the server, with the same `GOOGLE_PLACES_API_KEY`.
  - It works on any `ownerAddress` or `workAddress` input and fills the matching City, State & Zip.
  - The city comes from the community name Google shows in the suggestion (e.g. Granada Hills), not the official locality (Los Angeles).
  - The key must also allow "Places API (New)" Autocomplete; it's the same API, so the existing restriction covers it.
- **AI scope writing** (`lib/ai.js`, `public/ai.js`, `POST /api/ai/scope`): "✨ Write with AI" and "✨ Fix my writing" under every `<textarea data-ai="…">` (estimate, contract and change order scope boxes), with Undo. Calls Claude through the official `@anthropic-ai/sdk` with `ANTHROPIC_API_KEY` (Render env var; the browser never sees it). Model `claude-haiku-5-5` (the owner chose it for cost, about 0.05¢ per use), effort low; Haiku has no server-side refusal fallback, so a refusal shows a message. The prompt forbids inventing prices, dates, quantities, brands, warranties or legal terms and uses [brackets] for missing details. Login required; 40 requests per user per hour.
- Renewal reminder emails (`lib/reminders.js`) are checked hourly inside the app. They go out 60, 30, 7 and 1 days before, on the day, and once if lapsed.

## Files
- `lib/pdf.js`: the 1-page Change Order form.
- `lib/pdf-contract.js` and `lib/contract-text.js`: the 5-page legal-size Home Improvement Contract, plus Attachment A and the e-signature certificate.
  - **Attachment A = the Additional Description Form**, styled after the owner's paper form 204C: Contractor and RE: Project blocks (no fax), "This is an additional description of that certain contract… dated", ruled lines filled to the bottom, and Contractor / Owner or Agent signature lines (filled with the contract signatures). It's added when the page-1 description or the payment schedule overflows, or when the contract form's optional **Additional contract specifics** box (`additionalDescription`) is filled in. It prints on **Letter** paper (8.5×11), not legal like the contract pages (owner asked for "A4"; Letter is the US equivalent and fits the layout). The contract form's **"See Additional Description Form"** box (`descOnAttachment`) puts a checked ☒ box and that phrase on page 1 and writes the whole description on the form.
  - pdfkit gotcha: `doc.addPage({ size })` drops the document's zero margins (defaults to 72pt), so text near the bottom spills onto an extra page. Always pass `margin: 0` with a custom size.
- `server.js`: routes.
  - Admin pages are behind `ADMIN_PASSWORD`.
  - Customers sign at `/s/:token`.
  - `type: 'hic'` marks contracts; anything else is a change order.

## Design decisions the owner asked for (keep these)
- **Forms:**
  - Both forms closely match the owner's paper Builder's Book forms (206 and 203): the same wording, order and layout.
  - The owner was told Builder's Book's copyright notice says reproduction needs their permission.
- **Typography:**
  - **Both PDFs use Inter Tight**, the same typeface as the hub.
    - **Change order:** Regular throughout, with Light only for tiny captions. This is the weight the owner approved.
    - **Contract:** Regular text, with **SemiBold** for headings and the notices B&P 7159 requires in boldface. Don't drop the boldface on those.
    - Blank lines are thin and gray (#6f6f6f, 0.45pt) and the navy border is 2.2pt.
    - **Font files:** `assets/fonts/InterTight-*.ttf` are static instances made with `fonttools varLib.instancer --update-name-table`. Each weight **must have a unique PostScript name**. pdfkit dedupes fonts by name, and without unique names every weight silently renders as the first one loaded.
  - **All text is black**, including filled-in values. Only the legal citation notes on the contract stay red, as on the original.
  - The border is navy, #082A56, the brand color taken from the logo.
- **Contractor block:**
  - The contractor info is **printed permanently**, not a fill-in section.
  - **Change order:** the contractor box is style `c3`, an outlined card with a small "CONTRACTOR" label on its top edge, details on the left and the logo on the right.
  - **Contract:** the same outlined card in the left "DIRECT CONTRACTOR" column, with details on the left and the logo on the right.
  - The change-order # and date stay fillable.
- **Never** put the logo next to signature lines.
- **Change order:**
  - The Owner/Architect/Contractor/Field/Other box at the top is selectable.
  - Price and time choices are circled.
- **Contract:**
  - The customer enters initials, age(s) and an arbitration choice (voluntary).
  - If any owner is 65 or older, the 5-day right to cancel applies; otherwise the 3-day one.
  - The cancellation deadline is calculated in business days, which skip Sundays and holidays.
  - A second owner can sign, at the same time or later.
- **Dashboard page:**
  - A row of yearly totals, with a year picker that defaults to the current year in Pacific time.
  - A row of renewal tiles: green when more than 60 days are left, amber at 60 or fewer, red when expired.
- **Hub look:** the web app's style follows ndstudio.gov, toned down at the owner's request.
  - A light gray #F2F2F2 background with near-black text, in the Inter Tight font.
  - Hairline rules and no shadows. Figures sit in columns divided by vertical rules; status shows as dots; links carry ↗ arrows; labels are small uppercase gray.
  - Pill buttons in Onyx navy, which is the only accent color.
- **Team members:** the owner adds users in **Settings → Team**: a name, a username, an optional email and a password. Passwords are stored as scrypt hashes in `db.users` for login.
  - **Owner can see team passwords** (owner's explicit request, Dec 2026, "I'm the admin"): each user also has `passwordView`, an AES-256-GCM copy keyed from `SESSION_SECRET` (`sealPassword`/`openPassword` in `lib/store.js`; plain text never lands in db.json or backups). Settings → Team shows a Username / Password box per member (password masked, **Show** button) and an always-visible **Change password** field. Passwords set before this have no copy: the box says to set a new one. If `SESSION_SECRET` ever changes, the copies can't be read and the owner sets new ones.
  - **Logging in:** a member logs in with username and password. The owner leaves the username blank and uses `ADMIN_PASSWORD`. Failed logins are throttled to 10 per IP per 15 minutes.
  - **What a member sees:** only documents with `createdBy === their id`, including the dashboard totals and the "same customer" dropdown. They see the Google reviews tile and their own **Salesperson card** tile, but no Settings, no insurance or license tiles, and no contractor signature. The owner's saved signature is never auto-applied to members' documents; the owner signs those.
  - **Notifications:** signed and declined emails also go to the member who created the document.
  - **Owner's view:** sees everything, with "· Name" shown on members' documents. Documents created before Team existed have no `createdBy` and count as the owner's.
  - **Salesperson card:** each member has `hisNumber` and `hisExpires` (their Home Improvement Salesperson registration). The owner sets them in Settings → Team.
    - The tile uses the same green/amber/red colors. The owner sees every member's card in its own full-width **Team** section below Business.
    - Reminders go to the owner and the member.
    - New contracts a member creates prefill "Salesman: name / State Registration Number" from these fields.
  - **Code:** `lib/context.js` (AsyncLocalStorage) exposes the logged-in user to the views.
- **Invoices** (`/invoices`; files `lib/invoices.js`, `lib/routes-invoices.js`, `lib/views-invoices.js`, `lib/pdf-invoice.js`, `lib/lien-text.js`):
  - **Data:** stored in `db.invoices` (numbered INV-1001…), each tied to a contract (`contractId`). `createdBy` is copied from the contract, so team members see their own.
  - **Change orders:** a signed change order with an added cost can be invoiced too (the picker on /invoices/new lists contracts and signed change orders not yet billed).
    - Linked to a contract (`contractId`): redirects to the contract's invoice with that `co-<id>` line pre-checked, so the contract balance stays right.
    - Stand-alone (no contract, e.g. the contract was on paper): its own invoice with `contractId` = the change order's id; payments, receipts and lien releases work the same (final release once it's paid in full).
    - A `co-<id>` line can only be billed once across all invoices. The change order page shows a Payments card.
  - **Lines:** come from the contract's down payment, its progress payments and signed change orders linked to it (`contractId` on the change order form), plus an optional custom line. Lines already invoiced are hidden.
  - **Payments:** recorded by the owner or the member; there are no card payments. Each gets a receipt (RCT-1001…), emailed with a PDF.
  - **Lien releases:** the statutory unconditional release (§8134 progress, or §8138 final once the contract balance is 0) is signed with the owner's saved signature and title.
    - Cash, Zelle and bank transfers recorded by the owner are signed immediately. Checks wait for "Check cleared · sign & send".
    - Payments recorded by members wait for the owner, who gets an email.
  - **Status:** draft, unpaid, partially paid, paid, or overdue (when past the due date).
  - **Dashboard:** a Payments section shows collected (by payment date and year), outstanding, overdue, and lien releases waiting. Contract detail has a Payments card.
  - **Design:** invoice, receipt and release PDFs use a clean modern layout (white page, navy band, Inter Tight), not the Builder's Book look. The owner asked for "nicer, clean and modern."
  - **Payment methods** (`lib/pay-methods.js`): Zelle, Check, Credit card, Bank transfer, Cash and Other.
    - Details are set per method in Settings → Invoices; an empty detail turns the method off.
    - Each invoice stores `payMethods` (chosen on the new-invoice form, and editable on the invoice page). Methods are pre-checked only if marked "Checked by default" in Settings (`payDefaults`, empty until set; the owner didn't want all pre-checked). At least one method is required. Only those are printed under "How to pay" and in the invoice email. Web links in a method's details are clickable in the PDF.
    - Credit card is listed only, not processed: the owner pastes a Square or Stripe link, or a "call to pay" note. "Credit card" is also an option when recording a payment.
  - **Settings:** "Extra note on every invoice" (`paymentInstructions`) is printed under the methods, and "Your title" is used on releases.
- **Customers** (`/customers`; files `lib/routes-customers.js`, `lib/views-customers.js`; stored in `db.customers`). This replaced the Leads placeholder; `/leads` redirects here.
  - **Fields:** match the form field names (ownerName, owner2Name, ownerAddress, ownerCityStateZip, ownerPhone, ownerEmail, workAddress, workCityStateZip), plus notes, createdBy and createdByName.
  - **On the forms:** the contract and change order forms have a Customer picker (`customerPicker` in views.js) that fills the fields and sets `customerId` on the document. If no customer is picked, "Save this customer to Customers" (checked by default) creates one.
  - **Prefill:** `?customer=ID` on /contracts/new and /orders/new prefills the form. The customer page links to both.
  - **Import:** on first run, customers were built from existing documents, matched by creator and name.
  - **Team members:** see only their own customers.
- **Estimates** (`/estimates`; files `lib/estimates.js`, `lib/routes-estimates.js`, `lib/views-estimates.js`, `lib/pdf-estimate.js`; stored in `db.estimates`, numbered EST-1001…). Based on the owner's Builder's Book Bid-Proposal (form 201), but in the clean invoice-style layout the owner chose ("same clean version"), not a copy of the paper form.
  - **Fields:** customer fields (same names as contracts, with the Customer picker), job address (optional, "same as above"), scope and a single required "Total price" (`price`, like the paper form's "for the sum of $"). **No line items**: the owner asked to remove them. Old estimates that have `items` still show them; editing or duplicating one folds them into the scope and the total. payment terms text, start date, days to complete, valid for N days (default 30), notes. `preparedBy` = member's name or the owner's signer name.
  - **PDF:** parties, scope, items, total with the amount in words, payments, schedule, notes, performance-bond + CSLB notices, "not a contract" statement, Respectfully submitted / Approval block, then the Mechanics Lien Warning page (text from `contract-text.js`).
  - **Customer:** emailed with the PDF and a link to `/e/:token` (hidden in logs), where they approve by typing their name and signing, or decline. Approval emails the owner, the creator and the customer.
  - **Seen / Not seen yet** (owner's request, Dec 2026): `sent` shows as **Not seen yet** and `viewed` as **Seen**, with the first-seen time under the badge on the list and a 👁 line on the estimate page. The estimate email is now HTML too (navy "Review & approve online" button) with a 1×1 `/e/:token/seen.gif`; loading it, or opening `/e/:token` or its PDF while not logged in, calls `markSeen` (`seenAt`, `seenHow`, `emailOpenedAt`, `linkOpenedAt`, `lastSeenAt`, plus a History line). Pixel loads in the first 60 s after sending are ignored (mail scanners). Limits told to the owner: opening the PDF attachment can't be tracked; a customer whose mail app blocks images counts only when they tap the link; Apple Mail can load the image without the customer reading it; and the owner opening the copy in Gmail's **Sent** folder can mark it seen. Estimates emailed before this had no image, so they flip only on a link tap (or after "Email again").
  - **Status:** draft, sent, viewed, accepted (shown "Approved"), declined, or expired (shown when past valid-until and not answered). "Mark as approved" covers in-person/paper approvals. Approved estimates are locked; Duplicate makes a new version.
  - **Contractor signature** (`contractorSig`): the "Your signature" card on the estimate page. The owner can apply the saved Settings signature with one tap, and the owner's own estimates are auto-signed when emailed (if auto-sign is on; never on a member's estimate). Anyone can sign with a finger instead. Editing an estimate clears it. Printed above "Respectfully submitted · By".
  - **PDF look:** tiles and frames (owner's request, "looks naked"): shaded tiles for estimate info, prepared for and work at; a framed scope; a light gray total tile (not navy: too bold); payment and schedule cards; framed signature boxes.
  - **Turn into contract:** `/contracts/new?estimate=ID` prefills the contract (price = total, completion = start + days, items appended to the description) and links them (`estimateId` on the contract, `contractId` on the estimate).
- **Website leads** (`lib/routes-leads.js`, `POST /api/leads`, public, no login). The Free Estimate form on onyxgeneralbuilding.com (repo onyxgeneralbuilding-create/onyx-website) posts here.
  - Saves a Customer with `source: 'website'` and `leadStatus: 'new'` (no `createdBy`, so it's the owner's). The details (best day/time, project notes, page) go in `notes`. The Customers list and page show a blue "New from website" badge; **Mark as contacted** (`POST /customers/:id/contacted`) turns it gray ("From website").
  - Emails the owner (`NOTIFY_EMAIL`, reply-to the customer) and, if they gave an email, sends the customer a short confirmation (reply-to the owner). Email failures are logged and never block the form.
  - Guards: allowed origins only (onyxgeneralbuilding.com, www, the workers.dev test site, plus `LEAD_ORIGINS` env, comma-separated); a hidden honeypot field `website`; submits faster than 3 s after the page loaded (`t`) are dropped with a fake success; 10 requests per IP per hour (in memory); the same phone within 10 minutes isn't saved twice.
  - **Live rating for the website:** `GET /api/rating` (public, same allowed origins) returns `{ ok, rating, count }` from the reviews cache, cached 15 minutes by browsers. The website falls back to its built-in numbers when it fails.
  - JSON requests (`Accept: application/json`) get `{ ok }`; plain form posts are redirected to the site's `/thank-you/` or back to `/free-estimate/?error=…`.
- **Subcontractors** (`/subcontractors`; files `lib/routes-subs.js`, `lib/views-subs.js`; stored in `db.subs`). A **shared company phonebook**: everyone sees all subs and can add one; only the owner or whoever added a sub can edit or remove it.
  - **Fields:** companyName, contactName, trade (with suggestions), CSLB license #, phone, email, address + cityStateZip (address autofill works via the `address`→`cityStateZip` pair), optional licenseExpires / glExpires / wcExpires, notes.
  - **Paperwork badge:** red "expired" or amber "expires soon" (≤ 30 days) from the worst of the three dates. No reminder emails for subs yet.
  - **Not on the dashboard:** a Phonebook tile was added and then removed at the owner's request. The tab's page is titled "Subcontractor Phonebook"; each row has a navy **Call** button in the first column (visible on phones). Emails are plain text (no mailto pop-up).
  - **Next:** the owner will scan a subcontractor agreement to make it sendable for signature (the sub page has a placeholder card).
- **Job Costs** (`/job-costs`; files `lib/jobcost.js`, `lib/routes-jobcost.js`, `lib/views-jobcost.js`; stored in `db.costs`, numbered JC-1001…). **Internal only**: never on a customer page, PDF or email.
  - One sheet per contract (the default; `contractId`), or an unlinked list ("Just a list") with a job name and optional job value. The Job Costs page has two buttons, **+ Without a contract** and **+ For a contract**, and the picker shows "Just a list" first.
  - Lines in three sections: **Materials** (the sales-tax box was removed at the owner's request; old sheets with `taxPct` still count it until edited), **Labor**, **Other costs** (permits, dump fees, rentals, subs). Each line is description, **date** (bought or worked; new lines default to today, which the owner said is very important), qty, unit, unit cost; a cost with no qty counts once. Material and other lines also have **Bought from** (`vendor`), with suggestions: common LA suppliers (Home Depot, Contractor's Warehouse…) plus every store already used. The sheet page adds a **Spent by store** summary.
  - **Open / Closed** (owner's request, Dec 2026; Open is a red badge, Closed green): each sheet has `closed` + `closedAt`. The owner taps **✓ Mark job closed** (or **Reopen job**) on the sheet (`POST /job-costs/:id/status`, owner only; members just see the badge). The Job Costs list shows two tables, **Open jobs** above **Closed jobs** (owner's request), each with a Status column and its own totals. `closed-jobs-2026-12` closed every Andrew, Chabad and Jordan sheet except the Jordan electrical and fence job (the owner renamed some titles, e.g. "Chabad wall + storage", "Jordan - Round 1 (garage + fences)").
  - **Split the profit** (optional dropdown on the form, `splitWays` 2–5): the profit tile adds "Split N ways: $X each" (owner's request, Dec 2026; Jordan is split 2 ways).
  - Profit = job value − total cost. Job value is the contract price plus signed change orders (`contractLedger().adjusted`). Colors: green ≥ 15% margin, amber under 15%, red for a loss. The sheet page shows a big tinted **Profit tile** with a black frame (amount + margin), on the right of larger numbers for job value, materials, labor, other and total cost (owner asked for bigger numbers and a profit that stands out).
  - **✨ Paste a note** (top of the job cost form): the owner pastes a rough job note; `POST /api/job-costs/parse-note` sends it to Claude Haiku (`parseCostNote` in `lib/ai.js`, effort medium, 90 s timeout, 20 per user per hour). The JSON lines (cat, date, description, vendor, qty, unit, unitCost) are filled into the form for review, nothing is saved until Save. The job value is filled when the note states a total. Returns are negative amounts; crew food, dumpsters, permits and delivery go to Other. **"Replace the lines already on this sheet"** clears old lines first; a **Clear all lines** button does the same by hand. Built for the owner's "Andrew Roof" note (30 lines, $16,314 cost on $21,000).
  - **Who can see it:** linked sheets take the contract's `createdBy`, so a team member sees costs for their own contracts; the owner sees all. The owner also picks team members per sheet under **Who can see this** (`sharedWith` user ids). New sheets default to the whole team; sheets made before this have none until edited. Members can view and edit shared sheets but can't change who sees them. The contract page shows a "Job cost (internal)" card with totals or "+ Job cost".
- **Settings page layout** (Dec 2026, owner asked for "more organized, clear separation"): a sticky side menu (a scrolling tab row on phones) and one card per section in four groups: **You & your team** (Your signature, Team), **Documents & money** (Contracts, Invoices & payments), **Business** (Renewal dates + test reminder, Google reviews + Check now, Website leads blocked senders), **System** (Backup, Email & company info). Each settings card has its own Save; the form posts a hidden `section` and `POST /settings` keeps only that section's fields (`SECTIONS` in server.js), so saving one never resets another, then returns to that card's anchor. Anchors kept: #signature #team #contracts #payments #renewals #google #blocked #backup #email.
- **Top menu** (order chosen by the owner; Job Costs added after Estimates): + New · Dashboard · Estimates · Job Costs · Invoices · Documents · Customers · Subcontractors · Settings · Log out. The current page is underlined.
  - **Dashboard** (`/dashboard`) holds the "at a glance" totals, the year picker and the Business tiles. Titled **"Owner’s Dashboard"** for the owner, "Name’s Dashboard" for members. Everyone lands there: after logging in, on the bare CRM address (`/` redirects to `/dashboard`) and on `/login` when already logged in.
  - **Documents** (`/documents`; old `/?status=` links redirect there) is just the list, with the New buttons and status filters.
  - **Estimates** (`/estimates`): see below.
- **Branding:** the app is named **"Onyx General Building CRM (Version 1.0)"** (Dec 19, 2026; before that "Version BadAss 0.75", and 0.5 before Nov 30, 2026) (`appName`; formerly "Onyx Contracts Hub"). Customers see only the company name.

- **Website lead spam** (`lib/routes-leads.js`): requests with links or link code (http, www, `<a`, href, spammy TLDs) in name/address/city/details, or digits in the name, are dropped silently (the visitor still sees "thanks"; no customer, no emails). Phones must be a real US number (10 digits, or 11 starting with 1). **Block list** `settings.blockedLeads` (emails, `@domain`, phone numbers or words) is managed in Settings → **Blocked website senders**; a website lead's page has **"Spam? Block & delete"**, which blocks its email and phone and deletes it. The owner asked for this after link spam arrived through the Free Estimate form (Dec 2026).
  - **Spam folder** (Dec 2026, after human-written pitches and scams got through): leads that are **out of area** (another state, or a non-California zip; LA street names like Washington Blvd are excluded), match **sales-pitch/scam phrases** (`PITCH` in routes-leads.js), or that **Claude Haiku judges not a real customer** (`classifyLead` in `lib/ai.js`, 10 s timeout; on any AI error the lead counts as real) are saved with `leadStatus: 'spam'` and a `spamReason`, with **no emails**. Customers hides them; a **"Spam folder (N)"** button shows them (`/customers?spam=1`), and **Not spam** (`POST /customers/:id/not-spam`) moves one back as new. Spam leads are left out of the forms' customer picker.

- **One-time data updates** (`lib/migrations.js`, run at startup from server.js, recorded in `settings.migrationsDone` so each runs once). Used when the owner asks Claude to change live data, because Claude can't reach the Render disk or log in. `andrew-roof-2026-12` filled JC-1001 (only if it's the unlinked sheet with "Andrew" in the title) with the 30 lines from the owner's Andrew Roof note and a $21,000 job value. `chabad-2026-12` made the owner-only Chabad sheet (nobody in `sharedWith`: Yair must not see it). `jordan-2026-12` made the Jordan sheet shared with Yair, and `jordan-split-2026-12` set it to split 2 ways, and `yair-splits-2026-12` set a 2-way split on every sheet Yair made or is shared on (unless it already had one). Both refill an existing unlinked sheet with that name instead of adding a second one.

## Deployment (Render)
- **Service:** the dashboard name is `onyx-contracts-hub` (the owner renamed it). The address is still https://onyx-change-orders.onrender.com, and since Dec 19, 2026 also **https://crm.onyxgeneralbuilding.com** (Render custom domain; Cloudflare DNS CNAME `crm` → onyx-change-orders.onrender.com, DNS only).
  - **Duplicate removed (Dec 19, 2026):** a Render Blueprint ("Onyx Change Orders", from `render.yaml`) had created a second service named onyx-change-orders (…-g6a9.onrender.com) after the real one was renamed. The owner deleted the Blueprint and that service; only **onyx-contracts-hub** remains. `render.yaml` is no longer connected to anything (kept as a reference). Don't create a new Blueprint from it, or it will make another service.
- **Branch:** deployed from the `claude/customer-email-text-orders-79kttu` branch (auto-deploy on commit, set on the service itself).
  - Don't rename the service in `render.yaml`. That can create a second service. Rename it in the Render dashboard instead.
- **Instance:** the **Starter** plan with a disk, confirmed in November 2026. Each deploy causes about 1–2 minutes of downtime, because services with a disk can't do zero-downtime deploys, so batch changes when possible.
  - The Free plan loses data on restart and sleeps, which breaks reminders.
  - Memory is limited to 512 MB, so keep PDF generation light. The contract page text sizes are fixed in `FIXED_SCALE` for this reason. Measuring them on every request crashed the server.
- **Environment variables:**
  - `ADMIN_PASSWORD` and `SESSION_SECRET`.
  - Email: `SMTP_*`. `SMTP_PASS` is a Gmail App Password. The sender name comes from `EMAIL_FROM_NAME` (default "Onyx General Building"). It is built as {name, address} because a comma in "…, Inc." once made Gmail show the sender as just "Inc.".
  - `NOTIFY_EMAIL`.
  - `APP_URL` = https://crm.onyxgeneralbuilding.com (set Dec 19, 2026), so links in emails use the crm address. Without it, Render's `RENDER_EXTERNAL_URL` is used.
- **Auto-capital:** a script in `layout` capitalizes the first letter of every text input and textarea as you type (owner's request), and sets `autocapitalize="sentences"` for iPad. It skips email, username, password, payment-detail (`pm_`), link and place fields, anything starting with http/www or containing @, and any box with `data-nocap`.
- **Browser caching:** CSS and JS links are versioned (`?v=hash`), so Safari picks up style changes right away.
- **Logs:** every request is logged; customer signing tokens are hidden in the logs.

## Backups
- **Data:** Settings → Backup → **Download backup** (`/settings/backup`, owner only) returns a .zip (`lib/zip.js`, no compression) of `db.json` plus `pdfs/` (the frozen signed copies). `lastBackupAt` is shown in Settings.
- **Weekly email** (`lib/backup.js`): the same zip is emailed to `NOTIFY_EMAIL` every Sunday from 7 AM PT, checked hourly; it won't resend within 6 days. If the zip is over 20 MB, it's sent without PDFs and says so.
  - Settings → Backup has an on/off checkbox (`weeklyBackup`, on unless set false) and an "Email me a backup now" button.
- **Code:** pushing git tags from the cloud session is blocked, so named versions are saved as a `git archive` .zip sent to the owner. Version BadAss 0.5 = commit 7808d3d. GitHub → Code → Download ZIP on the branch also gets the latest.

## Testing
- Run the app locally with:
  `DATA_DIR=/tmp/x ADMIN_PASSWORD=t SESSION_SECRET=x PORT=3456 node server.js`
- Playwright with Chromium is used for end-to-end checks. To test email, point it at a local test mail server (the `smtp-server` package).
- Check PDFs visually with `pdftoppm`.

## Open to-dos
- **Workers' comp renewal:** due 2027-01-26. Update the certificate and dates when it renews.
