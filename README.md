# JobTrack (frontend)

Web interface for **JobTrack**, a job application tracker for students and recent graduates.
It talks to the FastAPI backend: [jobtrack-backend](https://github.com/Aiborfr/jobtrack-backend).

## Features

- Register / log in (JWT stored in the browser, sent as `Authorization: Bearer …`)
- **Dashboard**: number of applications per status (click a card to filter)
- **Upcoming deadlines** in the next 7 days and a warning for overdue ones
- **Add / edit / delete** applications: company, position, location, link, status, deadline, notes
- **Status tracking**: change the status straight from the list (saved → applied → interview → offer / rejected)
- **Search, filter and sort**, with pagination
- **Detail panel** with notes on interviews, requirements and next steps
- Every data screen handles four states: loading, error, empty and data

## Tech

- HTML, CSS and JavaScript – **Vue 3** (from a CDN, no build step)
- `fetch` for every API call; `response.ok` is always checked and each status code becomes a message on the page
- The backend validates everything again – a rule that only lives in the frontend is not a rule

```
index.html        # templates (v-if, v-for, v-model, @click)
css/styles.css    # layout and styling
js/config.js      # API base URL
js/api.js         # fetch wrapper + error handling
js/app.js         # Vue app: state (data), actions (methods), mounted()
```

## Run locally

1. Start the backend (see its README) on `http://localhost:8000`.
2. Serve this folder on port 5500 (the port allowed by the backend CORS settings):

```bash
python -m http.server 5500
```

3. Open <http://localhost:5500>.

To use another API address, run this once in the browser console:

```js
localStorage.setItem("jobtrack_api", "https://your-api.example.com")
```

## Author

Alvaro Ibor
