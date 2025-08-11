# Security System (Demo)

Simple security dashboard with authentication, recording simulation, alarm toggle, and alerts. Built with Node.js, Express, SQLite, and Bootstrap.

## Quick start

1. Install dependencies

```bash
npm install
```

2. Run in development (auto-restart)

```bash
npm run dev
```

3. Open http://localhost:3000

- Default admin: `admin` / `Admin@123` (change in `.env`)

## Scripts

- `npm start` — start server
- `npm run dev` — start with nodemon
- `npm run lint` — run ESLint

## Security

- Passwords hashed with bcrypt (12 rounds)
- Sessions via express-session
- Helmet for secure HTTP headers
- Basic input validation on username and password
- Simple login attempt limiter per session

## Testing

- Static analysis: `npm run lint`
- Dynamic analysis: run OWASP ZAP against `http://localhost:3000`
- Manual functional tests: register, login, record, alarm, simulate alert, admin overview