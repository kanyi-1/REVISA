# Revisa

Revisa is a short-quiz revision app. Students choose a subject and topic, take a multiple-choice quiz, get a server-calculated score, and explore subject-linked YouTube tutorials. Teachers use an admin workspace to manage subjects, quizzes, students, results, and tutorials.

## Features

- Student registration, login, logout, and authenticated API requests using JWT bearer tokens.
- Admin-only content management; public registration always creates a student.
- Subject and quiz CRUD, publishing controls, question validation, quiz-linked lesson links, and standalone subject tutorials.
- Responsive teacher dashboard with dedicated management workspaces, student account access controls, and result review.
- Explicit admin deletion cascades through dependent tutorials, review links, quizzes, and quiz attempt history.
- Quiz attempt limits, saved answers, server-enforced time limits, attempt ownership checks, and server-side grading.
- Attempt-time question snapshots preserve old results when teachers edit quiz content.
- Public quiz responses omit answer keys. Answer details are returned only after submission.
- JSON API, Helmet security headers, configurable CORS, and login rate limiting.
- Responsive frontend is served by Express from `frontend/` (added in the frontend stage).

## Technology

Node.js ES modules, Express, MongoDB, Mongoose 9, bcryptjs, JWT, and vanilla browser JavaScript/CSS/HTML.

## Setup on Windows

1. Install Node.js 20.19 or newer and MongoDB Community Server, or create a MongoDB Atlas database.
2. In PowerShell, open this project folder and copy the environment template:

   ```powershell
   Copy-Item backend/.env.example backend/.env
   ```

3. Edit `backend/.env`. Set `MONGODB_URI`, replace `JWT_SECRET` with a random string of at least 32 characters, and choose an `ADMIN_PASSWORD` of 10 or more characters. Keep `.env` private.
4. Install dependencies and seed sample data:

   ```powershell
   npm install
   npm run seed
   npm start
   ```

5. Open `http://localhost:3000`. Health check: `http://localhost:3000/api/v1/health`.

The seed command can be run again safely. It creates or updates the teacher account from the current admin values in `backend/.env`, then upserts the demo subjects, quizzes, and lesson links.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `development` or `production` |
| `PORT` | HTTP port; defaults to `3000` |
| `MONGODB_URI` | Local MongoDB or Atlas connection string |
| `JWT_SECRET` | Secret used to sign tokens; minimum 32 characters |
| `JWT_EXPIRES_IN` | JWT lifetime; defaults to `2h` |
| `ADMIN_NAME` | Display name for the seeded teacher account |
| `ADMIN_EMAIL` | Email for the seeded teacher account |
| `ADMIN_PASSWORD` | Password hashed by the seed command; never committed |
| `CORS_ORIGINS` | Optional comma-separated allowed browser origins for a separately hosted frontend |
| `TRUST_PROXY` | Optional Express proxy hop setting; set to `1` behind one hosting reverse proxy so rate limits see the client address |

When `CORS_ORIGINS` is empty, same-origin traffic and requests without an `Origin` header are accepted; other browser origins are rejected. Add the exact deployed frontend origin when hosting it separately.

## API

All API responses use `{ "success": true, "message": "...", "data": ... }` or `{ "success": false, "message": "...", "error": { "code": "..." } }`. Send protected requests with `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/register` | Public | Create a student account |
| POST | `/api/v1/auth/login` | Public | Sign in; rate limited |
| POST | `/api/v1/auth/logout` | Signed in | Revoke the current token |
| GET | `/api/v1/auth/me` | Signed in | Read the current user |
| GET | `/api/v1/subjects` | Public | List active subjects (`page`, `limit`, `search`) |
| GET | `/api/v1/subjects/:id` | Public | Read an active subject |
| GET | `/api/v1/quizzes?subject=:id` | Public | List published quizzes |
| GET | `/api/v1/quizzes/:id` | Public | Read a published quiz without answers |
| GET | `/api/v1/video-links?quiz=:id` | Public | Read the published review link for a quiz |
| GET | `/api/v1/tutorials?subject=:id` | Public | List active tutorials for an active subject |
| POST | `/api/v1/quizzes/:quizId/attempts` | Student | Start or resume an attempt |
| PATCH | `/api/v1/attempts/:id/answers` | Attempt owner | Save selected options |
| POST | `/api/v1/attempts/:id/submit` | Attempt owner | Submit and receive the server score |
| GET | `/api/v1/attempts/:id` | Attempt owner | Read an active attempt or submitted result |
| GET | `/api/v1/students/me/attempts` | Student | Paginated attempt history |
| GET/POST | `/api/v1/admin/subjects` | Admin | List or create subjects |
| GET/PATCH/DELETE | `/api/v1/admin/subjects/:id` | Admin | Read, update, or delete a subject |
| GET/POST | `/api/v1/admin/quizzes` | Admin | List or create quizzes |
| GET/PATCH/DELETE | `/api/v1/admin/quizzes/:id` | Admin | Read, update, or permanently delete a quiz and its attempt history |
| GET/POST | `/api/v1/admin/video-links` | Admin | List or create lesson links |
| PATCH/DELETE | `/api/v1/admin/video-links/:id` | Admin | Update or delete a lesson link |
| GET/POST | `/api/v1/admin/tutorials` | Admin | List or create subject-linked tutorials |
| PATCH/DELETE | `/api/v1/admin/tutorials/:id` | Admin | Update or delete a tutorial |
| GET | `/api/v1/admin/students` | Admin | Paginated student list with search, status, and activity |
| POST | `/api/v1/admin/students` | Admin | Create a student account (`name`, `email`, `password`) |
| PATCH | `/api/v1/admin/students/:id` | Admin | Activate or deactivate a student account |
| GET | `/api/v1/admin/attempts` | Admin | Paginated attempt review (`quiz`, `student`, `status` filters) |
| GET | `/api/v1/admin/attempts/:id` | Admin | Review one attempt |

See [`backend/docs/openapi.yaml`](backend/docs/openapi.yaml) for request schemas and examples. Import [`backend/postman/Revisa.postman_collection.json`](backend/postman/Revisa.postman_collection.json) into Postman for manual API checks.

### Quiz workflow

1. A signed-in student starts a published quiz. The server stores a private question snapshot and returns prompts/options without answer keys.
2. The student periodically saves answers using the attempt ID.
3. Submit sends the selected option indexes. The API validates ownership, attempt status, answer completeness, option bounds, and time limit.
4. The server compares each selection against the saved answer key and returns score, total, percentage, and review details. Scores sent by a client are ignored.

Teachers can unpublish or deactivate content to hide it. Permanent subject deletion removes its quizzes, tutorials, review links, attempts, and results; permanent quiz deletion removes its review link and attempt history. The dashboard confirms these destructive actions before sending them.

## Tests

With a local MongoDB instance running, run:

```powershell
npm test
```

By default the test suite clears and uses the local `revisa_test` database. It never uses the app's normal database URI.

If a local MongoDB server is already running, PowerShell can point the test suite at a dedicated disposable test database to avoid that binary download:

```powershell
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017/revisa_test'
npm test
Remove-Item Env:\MONGODB_TEST_URI
```

The test setup drops the database named in `MONGODB_TEST_URI` before it runs. Use a test-only local database or an isolated Atlas database; never point it at production data.

## Deployment

- **Render/Railway:** use Node 20+, build command `npm install`, start command `npm start`, and configure the environment variables in the hosting dashboard. Set `NODE_ENV=production`, use an Atlas URI with network access configured, and set a strong unique `JWT_SECRET`.
- **Netlify/Vercel:** the frontend can be deployed separately from the `frontend/` folder. Set its API base URL to the deployed backend and add its exact HTTPS origin to backend `CORS_ORIGINS`.
- Use the provider's HTTPS URL. Never upload `.env` or commit production credentials. Run the seed command only against the database you intend to initialize.

## Project files

The two-paragraph submission proposal is in [`PROPOSAL.md`](PROPOSAL.md). See [`HANDOVER.md`](HANDOVER.md) for the folder map, request flow, and common edits.
