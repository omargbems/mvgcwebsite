# Mountain of Victory Gospel Church website

Static site (no build step) hosted on Netlify, with Supabase as the database.

## Layout

    public/                the only folder Netlify publishes
      index.html           home page
      register.html        registration
      tools/id-cards.html  prints badges from a CSV (runs in the browser)
      assets/js/config.js  settings: links, Supabase URL and publishable key
    archive/               older page versions, not published
    scripts/check.mjs      runs on every deploy and pull request
    supabase/              security audit queries
    netlify.toml           publish folder, redirects, security headers

## Run locally

    npm run check
    npm run dev

## Deploy

Push to `main` and Netlify deploys. A pull request gets its own preview link.
Previews use the same live database, so test registrations are real rows.

If you change the Supabase project, update `assets/js/config.js` and the
`connect-src` address in `netlify.toml`.

To undo a bad release: Netlify > Deploys > pick an older one > Publish deploy.

## Privacy

Never commit guest CSVs, consent forms or other personal documents.
