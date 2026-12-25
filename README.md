# CUI Clinic Appointments (CSC337 Lab Final)

Ayesha Qaisar Cheema, FA23-BCS-023. Variant 3: clinic slot / appointment, 409 "Slot already taken".

- `api/`: the Express API from the midterm, extended with the `/api/v1` endpoints of the lab final
- `web/`: the Next.js frontend (App Router, TypeScript, Tailwind CSS)
- `DECISIONS.md`: rendering strategy of each page
- `evidence/`: test output and logs

## Run locally

You need Node.js 20 or newer. Use two terminals.

```
cd api
npm install
npm start
```

```
cd web
npm install
copy .env.example .env.local
npm run dev
```

Set `NEXTAUTH_SECRET` in `.env.local` (the file shows the command), then open http://localhost:3000.

Test users: `student1` / `pass1234` and `staff1` / `pass1234`.

## Tests

Run `npm test` in `web/` for the component tests (Jest) and the end-to-end test (Playwright, uses the installed Google Chrome). It starts its own servers on ports 3100 and 4100. Stop `npm run dev` first, because both use the `.next` folder.

Run `npm test` in `api/` for the API checks.

## Health and logs

`GET /api/health` returns 200, or 503 when the API is down. Logs are JSON lines (pino) and every line of a request has the same `correlationId`, in both projects:

```
curl -i -H "x-correlation-id: exam-FA23-BCS-023" http://localhost:3000/api/health
```

## Deploy

1. **API on Render**: New > Blueprint, choose this repository. `render.yaml` sets everything up. Copy the URL of the service.
2. **Frontend on Vercel**: import this repository and set **Root Directory** to `web`. Under Environment Variables add `API_BASE_URL` (the Render URL, without `/api/v1`) and `NEXTAUTH_SECRET` (a random value). Do not add `NEXTAUTH_URL`.
3. Open `/api/health` on the live site.

The API keeps its data in memory, so bookings are lost when it restarts. The free Render plan sleeps after some minutes without traffic and the first request then takes up to a minute, so open the API URL shortly before a demo.
