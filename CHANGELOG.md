# Changelog

## 0.2.0

- Blog: create, read, list and update posts (body as HTML, featured image from an address, categories, tags, SEO texts,
  publishing and scheduling), create and edit categories, and approve or answer comments. A new post stays unpublished
  unless the workflow publishes it. Text Language writes the texts of one language of a multilingual portal.
- Fixed: **Return All** now keeps the filters and the sort. Before, every Get Many with Return All on ignored them and
  answered all rows, in every resource. A workflow that worked around this still works, and gets only the filtered rows.

## 0.1.3

- Dropdowns load in the AI Agent tool form (Qorfechi Tool): CRM stages and lost reasons, activity types, projects,
  team members and notification templates answered "Invalid URL" there, because n8n builds the tool form without the
  node's credential and base URL for declarative lists. They are now methods that read the credential themselves.
  Values and labels stay the same, so workflows need no change.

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
