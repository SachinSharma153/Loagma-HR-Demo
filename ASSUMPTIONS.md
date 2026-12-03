# Build assumptions

- The local demo can use fictional submissions that match the public form. This is a working assumption based on the brief.
- Each application belongs to one job. A person can apply to multiple jobs, and each application progresses independently.
- Each submission preserves the contact details and résumé received for that job. Email addresses may repeat across submissions.
- Local seed data stands in for intake from the public form. SQLite stores each résumé's original bytes, filename and media type. PDF and plain-text samples open inline. Other types are served as downloads. Cover letters are optional text.
- Both roles share six stages, starting at Applied. A hiring admin can move an application to any stage, including reopening one or correcting an earlier decision.
- One local hiring admin performs all manual changes. Initial submission appears in history as an application-form event. Dates are stored in UTC and shown in the server's local time zone.
- Saving the current stage again creates no history entry. When two tabs request conflicting changes, the older form shows the latest state so the reviewer can reconsider.
- The inbox is small enough to list in full, newest submissions first. Search matches a substring of the name or email. Search and both filters can be combined.
- Each browser tab keeps its own review queue in the URL. Returning to a filtered inbox shows current matches after a stage change.
- The app runs on the local loopback interface with Node.js 24 and SQLite. The first launch seeds fictional submissions and later launches preserve local edits.
