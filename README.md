# Loagma Hiring

A local hiring inbox for reviewing applications and tracking stage changes. Six fictional submissions across two roles include contact details, PDF or plain-text résumés and optional cover letters.

## Run locally

Install Node.js 24 or later. From the project directory, run:

```sh
node server.js
```

Open http://127.0.0.1:3000. The app uses Node's built-in SQLite driver, HTTP server and server-rendered HTML. It needs no package install or environment file. Stop the server with Ctrl+C. Restarting it reuses the SQLite file in `data/`. You can set `PORT` or point `LOAGMA_DB` to a new file to start a separate demo.

## Review an application

1. Search for Mira or filter the inbox by role and stage.
2. Open her application and follow the résumé link.
3. Change her stage to Interview, save, and refresh. Her history shows who changed it and when. Return to the inbox and filter by Interview.

## Design decisions

The inbox focuses on one review cycle. Search narrows the queue, the application page puts the résumé beside the hiring decision, and history explains what changed. Returning from a review restores the original search and filters. A candidate moved out of the selected stage drops out of that queue.

Each application references a job and keeps a snapshot of the contact details the candidate submitted for that role. Stage history references the application, so separate applications by the same person can follow different paths.

A stage change writes the current stage and history entry in a single transaction. A revision number on the form prevents an older tab from overwriting a newer decision. Repeating a save for the current stage creates no duplicate history.

`database.js` contains the schema, demo data and update transaction. `server.js` handles requests, `views.js` renders pages, and `style.css` defines the layout. See [ASSUMPTIONS.md](ASSUMPTIONS.md) for scope and edge cases.
