import { createHmac, timingSafeEqual } from 'crypto';

// The portal signs with Standard Webhooks; a delivery older or newer than this is refused (replays)
export const TOLERANCE_SECONDS = 300;

/**
 * v1,<base64 HMAC-SHA256 of "id.timestamp.body"> with the secret's bytes (the part after whsec_, base64)
 */
export function signatureMatches(secret: string, id: string, timestamp: string, body: string, header: string): boolean {
	if (!secret || !id || !/^\d+$/.test(timestamp)) return false;
	if (Math.abs(Date.now() / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) return false;

	const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
	const expected = Buffer.from('v1,' + createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64'));

	return header.split(' ').some((candidate) => {
		const given = Buffer.from(candidate);

		return given.length === expected.length && timingSafeEqual(given, expected);
	});
}
