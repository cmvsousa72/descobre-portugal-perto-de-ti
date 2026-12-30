import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {ACCESS_KEY_PATTERN, createAccessKey, hashAccessKey} from '../src/lib/affiliate-access.ts';
test('private access key is random and separate from public referral', async()=>{
 const key=createAccessKey(); const second=createAccessKey();
 assert.match(key,ACCESS_KEY_PATTERN); assert.notEqual(key,second);
 assert.equal(ACCESS_KEY_PATTERN.test('carlos-123'),false);
 assert.equal(await hashAccessKey(key),createHash('sha256').update(key).digest('hex'));
 assert.notEqual(await hashAccessKey(key),key);
});
