# Expense Tracker

Express + MongoDB backend with a static HTML/CSS/JS dashboard frontend.

## Features
- Add income and expense transactions (amount, category, date, optional note)
- Balance, total income, and total expense calculated live from MongoDB (not stored redundantly)
- Full transaction history with All / Income / Expenses filtering and delete
- Spending-by-category doughnut chart
- Responsive dashboard, dark theme with green (income) / red (expense) coding

## Run it

```bash
cd server
npm install
cp .env.example .env   # set MONGO_URI to your local Mongo or Atlas cluster
npm start
```

Then serve the frontend:
```bash
cd client
npx serve .
```

If your API isn't on `http://localhost:5001`, update `API_BASE` at the top of `client/app.js`.

## API

| Method | Route                      | Description                          |
|--------|-----------------------------|---------------------------------------|
| GET    | /api/transactions            | List all transactions, newest first   |
| GET    | /api/transactions/summary    | Balance, totals, category breakdown   |
| POST   | /api/transactions            | Add a transaction                     |
| DELETE | /api/transactions/:id        | Delete a transaction                  |

No authentication is included here — every transaction is visible to everyone hitting the
API. If you want this scoped per-user, the auth pattern from the Notes app or Blog app
(JWT + an `owner` field on the model) drops in cleanly.
