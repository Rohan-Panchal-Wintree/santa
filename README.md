# Office Secret Santa 2026 — Simple One-Click Draw 🎄

A private Secret Santa site for your six employees (or any employee list): **log in → draw once → see the recipient's wishlist → manage your own wishlist**. There is no public signup and **no organizer action is needed to start drawing**.

## What's changed

- An employee clicks **🎰 DRAW MY SECRET SANTA NAME** and the server saves the randomly selected recipient to MongoDB immediately.
- The slot-machine reveal rolls festive placeholders (not real employee names) and stops on their actual recipient.
- The draw button disappears. Reopening or refreshing shows the **same saved recipient** automatically.
- The server guarantees one recipient per employee, no self-assignments, no duplicated recipients, and no dead ends for employees who draw later. Even simultaneous requests use MongoDB transactions to protect this.
- Each employee can add/edit/delete their own wishlist. They can **only see the wishlist of the recipient assigned to them**, once drawn.
- Organizer controls are optional and unlinked. The event doesn't wait for an organizer shuffle.
- Optional SMTP utility emails a new private login password to each employee's registered address.

## Windows installation

Requires Node.js 20+ and **MongoDB running as a replica set** (a MongoDB Atlas cluster is the easiest option). MongoDB transactions don't work with a standalone local mongod.

1. Extract the ZIP; open a terminal inside the `secret-santa` directory.
2. Run `npm install`.
3. Copy `.env.example` to `.env`, then configure your `MONGODB_URI` and a random `SESSION_SECRET` of at least 32 characters. For example, `copy .env.example .env` in Windows Command Prompt (or `Copy-Item .env.example .env` in PowerShell). **Never publish `.env`**.
4. Run `npm run import:employees -- ./examples/employees.csv --dry-run` to validate the included six-person CSV.
5. Run `npm run import:employees -- ./examples/employees.csv` **only if these users have not already been imported**. This prints each newly generated password once in your terminal. If you already imported the employees in an earlier version, **skip the import** and keep the existing MongoDB database; this update is compatible with existing accounts.
6. Run `npm start` (or `npm run dev`). Visit `http://localhost:3000`.
7. Each employee signs in with their own username or email and password and immediately gets the draw button. **They do not have to wait for organizer setup or reshuffling.**

**If you previously generated assignments:** Existing saved assignments are respected. A user who has already revealed a recipient continues seeing that person. The button appears only for users who haven't revealed. If you want a brand-new round, the optional organizer-only controls can reset the whole event (see below).

## Email credentials directly to each employee (optional)

To email each employee **a new initial password**, configure the following additional settings in `.env` using credentials from your email provider:

```env
SMTP_HOST=smtp.your-email-provider.com
SMTP_PORT=587
SMTP_USER=your-smtp-login
SMTP_PASS=your-smtp-app-password
SMTP_FROM="Office Secret Santa <santa@yourdomain.com>"
```

Then run:

```powershell
npm run email:credentials -- all
```

The tool checks the SMTP connection, generates a **new unique password for every active employee**, saves its bcrypt hash, and sends that employee their username and password **to the email address already in MongoDB**. It does not display passwords in the console. Any older password for the employee stops working after the replacement is saved.

To re-send/reset **only one** employee's credentials after a delivery failure:

```powershell
npm run email:credentials -- employee@example.com
```

**Important:** Sending initial passwords by email has inherent security risks. Use your organization's approved SMTP provider and require recipients to keep the messages private. The app currently has no password-change or password-reset screen, so distribute and protect credentials carefully. Email delivery is not available until you configure a real SMTP account. The tool uses `nodemailer`; run `npm install` after extracting this version.

## Optional hidden organizer access

The site works without the organizer. If you want full-event reshuffling, create the organizer account with `npm run setup:organizer` and open `http://localhost:3000/organizer-control`. It displays only aggregate statistics and cannot read private name assignments or wishlists. A reshuffle changes **every** recipient, resets reveal status, and retains wishlists. Do not use it unless you intentionally want to reset all draws. You may leave this unconfigured.

## Main API routes

- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/santa/status` (only your status and, after revealing, **your** recipient's name)
- `POST /api/santa/reveal` (one-per-round draw; repeated requests safely return the same name)
- `GET /api/wishlist/me`, `POST /api/wishlist/me`, `PUT/DELETE /api/wishlist/me/:itemId`
- `GET /api/wishlist/recipient` (only the person assigned to the authenticated employee, after drawing)

## Data and security

- All draws are in MongoDB `Assignment` documents with unique indexes for giver and recipient per round. No employee may choose a recipient.
- Drawing computes only feasible remaining recipients using bipartite matching; the event document is a transaction write fence against racing requests.
- Sessions are HTTP-only, CSRF-protected and stored in MongoDB. Authentication includes bcrypt, rate limiting and role checks. No public registration is provided.
- Don't modify participating employee accounts after the first draw has happened without managing the event round; the roster must remain fixed throughout drawing.
- The included `examples/employees.csv` contains the employee email addresses supplied for this event. Keep the ZIP private if those addresses are sensitive.

## Test

`npm test` checks the original derangement algorithm and on-demand one-click assignment invariants for 2, 5, 6, 10, 20, and 50 people. JavaScript files can also be syntax-checked with `node --check`.

**Testing limitation:** Database integration, SMTP delivery, and browser rendering require a running MongoDB replica set, an SMTP account, and a browser; the provided offline automated tests do not test those external services. Test a small private instance before deploying to production.

## Troubleshooting

- **`Cannot init client`**: `.env` is missing, or `MONGODB_URI` is invalid.
- **`Transaction numbers are only allowed on a replica set`**: use a MongoDB Atlas cluster or configure the local server as a replica set.
- **Cannot find CSV**: run the import script with the path to its existing file, e.g. `./examples/employees.csv`.
- **Employee already exists**: don't import twice; use your existing account, or use the SMTP credential email/reset utility.
- **Employee can no longer draw**: their name has already been drawn; seeing the saved recipient is intentional.
