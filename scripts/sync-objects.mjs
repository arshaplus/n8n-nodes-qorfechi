#!/usr/bin/env node
/**
 * Writes nodes/QorfechiTrigger/objects.json: for each object a webhook event can name, the API path that reads it, so the
 * trigger can fetch the full record. The portal's events carry only {object, id, parent_id}; a child object's path has
 * one {placeholder} that takes parent_id.
 *
 * Source: the portal's entity manifest (Modules/Integration/Resources/api/entities.json of the qorfechi repository).
 *
 *   node scripts/sync-objects.mjs ../qorfechi/Modules/Integration/Resources/api/entities.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
if (!source) {
	console.error('Usage: node scripts/sync-objects.mjs <path to entities.json>');
	process.exit(1);
}

const manifest = JSON.parse(readFileSync(source, 'utf8'));
const paths = {};

for (const endpoint of manifest.endpoints ?? []) {
	if (!endpoint.webhooks || !(endpoint.operations ?? []).includes('show')) continue;
	paths[endpoint.object] = endpoint.path;
}

// Events that are not an entity's own: their object is read on these paths (order.*, crm.lead.created, …)
Object.assign(paths, {
	order: 'orders',
	case: 'crm/cases',
	contact: 'crm/contacts',
	product: 'products',
	booking: 'booking/bookings',
});

const sorted = Object.fromEntries(Object.entries(paths).sort(([a], [b]) => a.localeCompare(b)));

// JSON, not code: a static map, read by the trigger with resolveJsonModule
const target = join(dirname(fileURLToPath(import.meta.url)), '..', 'nodes', 'QorfechiTrigger', 'objects.json');
writeFileSync(target, JSON.stringify(sorted, null, '\t') + '\n');
console.log(`${Object.keys(sorted).length} objects written to ${target}`);
