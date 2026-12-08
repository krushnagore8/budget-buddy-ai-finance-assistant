# Budget Buddy

Budget Buddy is a personal finance web app for recording income and expenses, monitoring budgets, and reviewing spending patterns.

## Features

- Create multiple accounts and set a default account.
- Add, edit, filter, and delete income and expense transactions.
- Track monthly spending against a budget and configure email alert thresholds.
- Scan a receipt with Gemini to fill in transaction details.
- Ask the AI assistant questions about account activity and budgets, including by voice.
- Schedule recurring transactions with Inngest.
- Authenticate with Clerk and protect selected requests with Arcjet.

## Screenshots

These screenshots use sample demo data to show the main app flows.

### Landing page

![Budget Buddy landing page](public/screenshots/landing-page.webp)

### Dashboard

![Budget Buddy dashboard](public/screenshots/dashboard.webp)

### Transactions and accounts

![Recent transactions and accounts](public/screenshots/transactions-and-accounts.webp)

### Add a transaction

![Add transaction form with receipt scanning](public/screenshots/add-transaction.webp)

### Budget tracking

![Monthly budget and email alert thresholds](public/screenshots/budget.webp)

### Finance assistant

![Budget Buddy finance assistant](public/screenshots/assistant.webp)

## Technology

- Next.js App Router, React, and Tailwind CSS
- Prisma ORM with SQLite for local development
- Clerk authentication
- Gemini API for receipt scanning and finance assistant responses
- Inngest for recurring transaction processing
- Arcjet for request protection and rate limiting
- SMTP or Resend for budget alert emails

## Run locally

### Requirements

- Node.js 18.18.0 or newer
- npm
- Clerk and Arcjet development keys

### Setup

1. Install packages:

   ```bash
   npm install
   ```

2. Copy the example environment file and add your own keys. On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

   On macOS, Linux, or Git Bash:

   ```bash
   cp .env.example .env
   ```

3. Create the local SQLite database from the checked-in migrations:

   ```bash
   npx prisma migrate deploy
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Visit [http://localhost:3000](http://localhost:3000).

The app requires a valid `ARCJET_KEY` and Clerk keys to start and authenticate. Add a `GEMINI_API_KEY` to use receipt scanning and the AI assistant. Configure SMTP or Resend to send budget alert emails. Never commit `.env` or real credentials.

## Environment variables

See [.env.example](.env.example) for the required names. The project uses SQLite, so `DATABASE_URL` points to a local file; `DIRECT_URL` is not used. The SQLite database file is generated locally by Prisma and is intentionally excluded from Git.

## Data and deployment

SQLite is configured for local development. A hosted deployment needs a persistent database appropriate for its hosting platform, plus production credentials and a separate production Clerk instance. Do not expose a database seed or reset endpoint in a deployed app.
