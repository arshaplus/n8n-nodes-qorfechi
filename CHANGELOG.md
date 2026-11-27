# Changelog

## 0.1.2

- README shows the npm version, CI status and license. The first version published through npm's trusted
  publishing from GitHub Actions, with no npm token.

## 0.1.1

- The trigger's map of objects to API paths is stored as pairs, so n8n's package scanner no longer reads an object
  name such as academy_certificate as a hard-coded secret. Nothing changes for workflows.

## 0.1.0

- Qorfechi node: CRM cards, activities and contacts; tasks with comments; orders, products and invoices; bookings;
  support tickets; notifications from the portal's approved templates. Dropdowns come from the portal, lists page
  through with Return All, and the node works as an AI Agent tool.
- Qorfechi Trigger: starts a workflow on the portal's events, registers and removes its own webhook, checks every
  delivery's signature, skips repeats and reads the full record with the same key.
