#!/usr/bin/env node
/**
 * Real Redis 7 integration verifier (zero extra dependencies — native TCP RESP2).
 * Executes PING, distributed NX/PX lock, Lua compare-and-delete unlock, and Lua CAS.
 */
import net from 'node:net';
import assert from 'node:assert/strict';

const host = process.env.CI_REDIS_HOST || '127.0.0.1';
const port = Number(process.env.CI_REDIS_PORT || 6379);

function encodeResp(args) {
  let out = `*${args.length}\r\n`;
  for (const a of args) {
    const s = String(a);
    out += `$${Buffer.byteLength(s, 'utf8')}\r\n${s}\r\n`;
  }
  return out;
}

function createRespClient() {
  const socket = net.createConnection({ host, port });
  let buffer = '';
  const waiters = [];

  function parseOne() {
    if (!buffer.length) return undefined;
    const prefix = buffer[0];
    const lineEnd = buffer.indexOf('\r\n');
    if (lineEnd === -1) return undefined;
    const line = buffer.slice(1, lineEnd);

    if (prefix === '+' || prefix === '-' || prefix === ':') {
      buffer = buffer.slice(lineEnd + 2);
      if (prefix === '-') return { err: new Error(line) };
      if (prefix === ':') return { val: Number(line) };
      return { val: line };
    }
    if (prefix === '$') {
      const len = Number(line);
      if (len === -1) {
        buffer = buffer.slice(lineEnd + 2);
        return { val: null };
      }
      const start = lineEnd + 2;
      if (Buffer.byteLength(buffer.slice(start), 'utf8') < len + 2) return undefined;
      const val = buffer.slice(start, start + len);
      buffer = buffer.slice(start + len + 2);
      return { val };
    }
    if (prefix === '*') {
      const count = Number(line);
      const saved = buffer;
      buffer = buffer.slice(lineEnd + 2);
      const arr = [];
      for (let i = 0; i < count; i++) {
        const item = parseOne();
        if (item === undefined) {
          buffer = saved;
          return undefined;
        }
        if (item.err) return item;
        arr.push(item.val);
      }
      return { val: arr };
    }
    throw new Error(`Unsupported RESP prefix: ${prefix}`);
  }

  socket.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    while (waiters.length) {
      const parsed = parseOne();
      if (parsed === undefined) break;
      const w = waiters.shift();
      if (parsed.err) w.reject(parsed.err);
      else w.resolve(parsed.val);
    }
  });

  const send = (...args) =>
    new Promise((resolve, reject) => {
      waiters.push({ resolve, reject });
      socket.write(encodeResp(args));
    });

  return { send, close: () => socket.end() };
}

const REDIS_CAS_LUA_SCRIPT = `
local raw = redis.call('GET', KEYS[1])
local expected = tonumber(ARGV[1])
local nextPayload = ARGV[2]
local currentRev = 0
if raw then
  local ok, decoded = pcall(cjson.decode, raw)
  if not ok then
    return redis.error_reply('ERR_CORRUPT_ENVELOPE')
  end
  if decoded and type(decoded.revision) == 'number' then
    currentRev = decoded.revision
  end
end
if expected >= 0 and currentRev ~= expected then
  return {0, currentRev}
end
redis.call('SET', KEYS[1], nextPayload)
return {1, currentRev + 1}
`.trim();

const REDIS_UNLOCK_LUA_SCRIPT = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`.trim();

async function main() {
  const client = createRespClient();
  try {
    const pong = await client.send('PING');
    assert.equal(pong, 'PONG');

    const lockKey = `nexo:ci:lock:${Date.now()}`;
    const ok1 = await client.send('SET', lockKey, 'token-a', 'NX', 'PX', 5000);
    assert.equal(ok1, 'OK');
    const ok2 = await client.send('SET', lockKey, 'token-b', 'NX', 'PX', 5000);
    assert.equal(ok2, null);

    // Wrong owner token must not release lock
    const badUnlock = await client.send('EVAL', REDIS_UNLOCK_LUA_SCRIPT, 1, lockKey, 'token-b');
    assert.equal(badUnlock, 0);
    // Correct owner token releases lock
    const goodUnlock = await client.send('EVAL', REDIS_UNLOCK_LUA_SCRIPT, 1, lockKey, 'token-a');
    assert.equal(goodUnlock, 1);

    // Atomic CAS revision increment + conflict detection
    const casKey = `nexo:ci:cas:${Date.now()}`;
    const r1 = await client.send('EVAL', REDIS_CAS_LUA_SCRIPT, 1, casKey, 0, JSON.stringify({ revision: 1, v: 'a' }));
    assert.deepEqual(r1, [1, 1]);
    const rConflict = await client.send('EVAL', REDIS_CAS_LUA_SCRIPT, 1, casKey, 0, JSON.stringify({ revision: 2, v: 'stale' }));
    assert.deepEqual(rConflict, [0, 1]);
    const r2 = await client.send('EVAL', REDIS_CAS_LUA_SCRIPT, 1, casKey, 1, JSON.stringify({ revision: 2, v: 'b' }));
    assert.deepEqual(r2, [1, 2]);
    await client.send('DEL', casKey);

    console.log('[PASS] Redis 7 integration verified: PING, NX/PX lock, Lua unlock, Lua CAS.');
  } finally {
    client.close();
  }
}

await main();
