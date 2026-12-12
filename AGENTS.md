# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a Node.js/Express POS and Khata ledger. `server.js` starts the app; `routes/` defines HTTP endpoints; `lib/` contains pricing, GST, coupons, orders, inventory, ledger, invoices, reports, dates, and JSON storage logic. The browser UI is in `public/index.html`, `public/js/app.js`, and `public/css/style.css`. `config.js` holds shop and business defaults. `data/db.json` is the application’s JSON store. `test/invoice.test.js` covers invoice calculations and GST reconciliation; `docs/architecture.svg` diagrams the corrected architecture, while `docs/architecture-before.svg` records the original calculation divergence.

## Build, Test, and Development Commands

- `npm install` installs the dependencies declared in `package.json`.
- `npm start` runs the Express server at `http://localhost:3000` (or `PORT` if set).
- `node --test` discovers and runs the repository's automated tests.
- `node --test test/invoice.test.js` runs the focused invoice and GST reconciliation tests.
- `npm test` is currently a placeholder that exits with an error; use the Node.js commands above.

There is no separate build, lint, or formatting command configured.

## Coding Style & Naming Conventions

Match the existing CommonJS JavaScript style: two-space indentation, semicolons, single-quoted strings, and `var`/function expressions. Use lower camel case for functions and variables, and descriptive lowercase filenames such as `pricing.js` or `gst-reconciliation`. Keep route handlers thin and put reusable business rules in `lib/`. No formatter or linter is configured.

## Testing Guidelines

Automated tests use Node.js built-in `node:test` and `node:assert/strict`; the current suite covers HSN GST, coupon rules, tax rounding, invoice rendering, historical snapshots, and reconciliation. Keep fixtures in memory and never modify `data/db.json` during tests. For a behavior change, run the relevant test command and manually verify the affected API and browser flow; include reproducible verification steps in the pull request.

## Commit & Pull Request Guidelines

Recent history uses short, descriptive, lowercase summaries (for example, `support hsn gst slabs and coupon maxDiscount caps`); no formal commit convention is enforced. Use a concise imperative summary. Pull requests should explain the behavior change, link the ticket, list verification performed, and include screenshots for visible UI changes. Call out data or configuration impact.

## Data & Configuration Safety

The app writes orders and other business state to `data/db.json`; avoid using the live file for experiments. Use disposable data when manually exercising write endpoints. Keep credentials and deployment-specific values out of source control; review `config.js` before changing defaults.

## Workshop Engineering Rules

- Verify the working directory and Git repository root before making changes.
- Understand and reproduce bugs before implementing fixes. Write characterization tests before changing production behavior, and demonstrate failing regression tests before implementing bug fixes.
- Prefer Node.js built-in `node:test` and `node:assert/strict` for automated testing. Use isolated in-memory fixtures or disposable test data; never modify `data/db.json` during automated testing.
- Make the smallest justified changes within the assigned ticket’s permitted scope. For Ticket 1, production changes are restricted to `lib/invoice.js` and `lib/tax.js` only if necessary. Do not add unnecessary dependencies or refactor unrelated modules.
- After implementation, run relevant tests and review the complete diff. Report test commands and results, changed files, and remaining risks.
- Ask for approval before committing, pushing, opening pull requests, or executing destructive commands.
- Never expose credentials or unrelated personal files. Clearly distinguish verified facts from assumptions.
