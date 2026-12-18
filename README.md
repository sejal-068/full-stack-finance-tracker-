# Spendly — Full Stack Expense Tracker

A responsive expense tracker built with HTML, CSS, vanilla JavaScript, Node.js and Express.

## Features
- Sign up and login using JWT authentication.
- Passwords hashed with bcrypt.
- Add, view, edit and delete expenses.
- Expense fields: category, amount and optional comments.
- Expenses sorted newest first.
- User-specific expense data.
- Dashboard totals, current-month total and expense count.
- Category-wise doughnut chart.

## Run locally
1. Install Node.js (LTS).
2. Open this folder in VS Code.
3. Open the terminal in this folder and run:
   ```bash
   npm install
   ```
4. Copy `.env.example` to `.env`.
5. In `.env`, set a long random `JWT_SECRET`.
6. Start the server:
   ```bash
   npm run dev
   ```
   Or use `npm start`.
7. Open http://localhost:5000

## Project structure
```text
expense-tracker/
├── data/
│   ├── users.json
│   └── expenses.json
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── .env.example
├── .gitignore
├── package.json
├── README.md
└── server.js
```

## API routes
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user |
| GET | `/api/expenses` | List current user's expenses |
| POST | `/api/expenses` | Add expense |
| PUT | `/api/expenses/:id` | Update expense |
| DELETE | `/api/expenses/:id` | Delete expense |

## Notes
- This learning project uses local JSON files for persistence, so it does not require a database setup. For production or multiple concurrent users, use MongoDB or PostgreSQL instead.
- Keep `.env` private and never commit it.
- The chart uses Chart.js from its CDN, so an internet connection is needed for the chart library and Google Fonts.
