```markdown
# Practice Tasks

A tiny task list used in the Introduction to Build.Unosquare course.

Run: npm start (opens on http://localhost:3000)

Tests use node:test. Run them with npm test.
```

## Health check

`GET /api/health` reports whether the server process is responding. It needs no authentication and performs no dependency or data checks.

- **Method:** `GET` and `HEAD` (other methods return `405 Method Not Allowed` with `Allow: GET, HEAD` and `{ "error": "Method not allowed" }`; `HEAD` returns the same status and headers with no body)
- **Path:** `/api/health` (query strings are ignored; `/api/health/` is not handled)

Example response (`200 OK`, `Content-Type: application/json`):

```json
{ "status": "ok" }
```

Sample request:

```sh
curl -i http://localhost:3000/api/health
```