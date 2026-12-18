# Personas - EPIC-1

## Invoice Clerk
Creates invoices through the web page. Not technical. Needs to know at once whether an invoice was created, and when it was not, what to fix.

## API Integrator
A developer (or another client) calling `POST /invoices` directly. Needs the server to refuse bad data with a clear, machine-readable `400` so invalid invoices never exist.
