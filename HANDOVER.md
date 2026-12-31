# Revisa handover

## Folder map

```text
backend/                   Backend source, tests, API docs, Postman collection, and local environment file
backend/src/config/        Mongoose connection
backend/src/controllers/   HTTP handlers and request orchestration
backend/src/middlewares/   JWT/role checks, rate limit, error response
backend/src/models/        Mongoose schemas and indexes
backend/src/routes/        API path definitions
backend/src/utils/         Validation, response helpers, logger, seed script
backend/src/index.js       Express application factory
backend/src/server.js      Environment checks, database connection, listener
backend/test/              Automated API tests
backend/docs/              OpenAPI contract
backend/postman/           Postman collection
backend/.env.example       Backend environment template
frontend/                 Browser app assets (served by Express or Netlify)
package.json               Root commands delegate to backend files
```

## How a request flows

1. `backend/src/server.js` loads `backend/.env`, checks required secrets, connects to MongoDB, and starts the Express app from `backend/src/index.js`.
2. The app applies Helmet, CORS, and JSON body size limits before routing under `/api/v1`.
3. A route can add `requireAuth` and `requireRole`. The auth middleware verifies the bearer JWT, checks its revocation record, and reloads the active user from MongoDB.
4. A controller validates input with `backend/src/utils/validation.js`, calls Mongoose models, and returns a consistent success response.
5. Errors flow into `backend/src/middlewares/errorHandler.js`, which maps validation, duplicate, malformed JSON, and unexpected failures into JSON responses.

## Common changes

- **Add a field to a resource:** update the Mongoose schema, allow and validate the field in its controller, update the OpenAPI schema and Postman examples, then add a test.
- **Add an endpoint:** add the handler in the appropriate controller, wire it in a route module, and check that authentication and role middleware cover it.
- **Add a subject:** use an admin account with `POST /api/v1/admin/subjects`; do not edit user roles from a browser.
- **Change quiz content:** use the admin quiz endpoints. Attempts keep a question snapshot, so already completed results remain consistent.
- **Change the demo teacher password:** edit `ADMIN_PASSWORD` in `backend/.env` and rerun `npm run seed`. The seed script hashes the value before saving it.
- **Allow a deployed frontend:** add its exact origin to `CORS_ORIGINS`, comma-separated if there are multiple sites, then restart the backend.
- **Change the API base URL in the frontend:** edit `window.REVISA_API_URL` in `frontend/config.js`; the value can be the backend origin or its `/api/v1` URL.

## Scope and manual handover

Revisa uses objective multiple-choice scoring on the server. It does not use AI marking. Production hosting, MongoDB Atlas setup, GitHub submission, proposal, walkthrough file/video, and the in-class demo still require the project owner’s accounts and actions.
