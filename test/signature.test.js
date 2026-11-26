// Runs on the built files: npm run build && npm test
const { test, mock } = require('node:test');
const assert = require('node:assert/strict');
const { signatureMatches } = require('../dist/nodes/QorfechiTrigger/signature.js');

// Made by the portal's own signing code (PHP hash_hmac) for this secret, id, time and body
const SECRET = 'whsec_MDEyMzQ1Njc4OWFiY2RlZmdoaWprbG1u';
const ID = 'evt_01testevent';
const TIMESTAMP = '1764200000';
const BODY = '{"id":"evt_01testevent","type":"work_task.updated","data":{"object":"work_task","id":7,"title":"تماس با مشتری"}}';
const SIGNATURE = 'v1,KuhHcskwLUh+omECZOw9Qjc/5sMBpHEpyIZP0LLOP0M=';

const at = (seconds) => mock.method(Date, 'now', () => seconds * 1000);

test('accepts the portal\'s signature, also among rolled ones', () => {
	at(Number(TIMESTAMP) + 10);
	assert.equal(signatureMatches(SECRET, ID, TIMESTAMP, BODY, SIGNATURE), true);
	assert.equal(signatureMatches(SECRET, ID, TIMESTAMP, BODY, 'v1,old+signature= ' + SIGNATURE), true);
	mock.restoreAll();
});

test('refuses a changed body, id, secret or a missing header', () => {
	at(Number(TIMESTAMP));
	assert.equal(signatureMatches(SECRET, ID, TIMESTAMP, BODY.replace('7', '8'), SIGNATURE), false);
	assert.equal(signatureMatches(SECRET, 'evt_other', TIMESTAMP, BODY, SIGNATURE), false);
	assert.equal(signatureMatches('whsec_' + Buffer.from('another-secret').toString('base64'), ID, TIMESTAMP, BODY, SIGNATURE), false);
	assert.equal(signatureMatches(SECRET, ID, TIMESTAMP, BODY, ''), false);
	assert.equal(signatureMatches('', ID, TIMESTAMP, BODY, SIGNATURE), false);
	mock.restoreAll();
});

test('refuses a delivery more than five minutes away (replay)', () => {
	at(Number(TIMESTAMP) + 301);
	assert.equal(signatureMatches(SECRET, ID, TIMESTAMP, BODY, SIGNATURE), false);
	at(Number(TIMESTAMP) - 301);
	assert.equal(signatureMatches(SECRET, ID, TIMESTAMP, BODY, SIGNATURE), false);
	mock.restoreAll();
});
