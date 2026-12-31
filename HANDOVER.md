# Revisa handover

## Folder map

```text
public/                    Browser app assets (served by Express or Netlify)
public/js/views/           Subject, quiz, result, history, and admin screens
public/css/                normalize.css and Revisa design tokens/components
src/config/db.js           Mongoose connection
src/controllers/           HTTP handlers and request orchestration
src/middlewares/           JWT/role checks, rate limit, error response
src/models/                Mongoose schemas and indexes
src/routes/                API path definitions
src/utils/                 Validation, response helpers, logger, seed script
src/index.js               Express application factory
src/server.js              Environment checks, database connection, listener
test/                      Automated API tests
docs/openapi.yaml          API contract
postman/                   Postman collection
```

## How a request flows

1. `src/server.js` loads `.env`, checks required secrets, connects to MongoDB, and starts the Express app from `src/index.js`.
2. The app applies Helmet, CORS, and JSON body size limits before routing under `/api/v1`.
3. A route can add `requireAuth` and `requireRole`. The auth middleware verifies the bearer JWT, checks its revocation record, and reloads the active user from MongoDB.
4. A controller validates input with `src/utils/validation.js`, calls Mongoose models, and returns a consistent success response.
5. Errors flow into `src/middlewares/errorHandler.js`, which maps validation, duplicate, malformed JSON, and unexpected failures into JSON responses.

## Common changes

- **Add a field to a resource:** update the Mongoose schema, allow and validate the field in its controller, update the OpenAPI schema and Postman examples, then add a test.
- **Add an endpoint:** add the handler in the appropriate controller, wire it in a route module, and check that authentication and role middleware cover it.
- **Add a subject:** use an admin account with `POST /api/v1/admin/subjects`; do not edit user roles from a browser.
- **Change quiz content:** use the admin quiz endpoints. Attempts keep a question snapshot, so already completed results remain consistent.
- **Change the demo teacher password:** edit `ADMIN_PASSWORD` in `.env` and rerun `npm run seed`. The seed script hashes the value before saving it.
- **Allow a deployed frontend:** add its exact origin to `CORS_ORIGINS`, comma-separated if there are multiple sites, then restart the backend.
- **Change the API base URL in the frontend:** edit `window.REVISA_API_URL` in `public/config.js`; the value can be the backend origin or its `/api/v1` URL.

## Scope and manual handover

Revisa uses objective multiple-choice scoring on the server. It does not use AI marking. Production hosting, MongoDB Atlas setup, GitHub submission, proposal, walkthrough file/video, and the in-class demo still require the project owner’s accounts and actions.
