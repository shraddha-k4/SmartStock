const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'newpassword',
  'currentpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'secret',
  'mfasecret',
  'encryptedsecret',
  'authorization',
  'cookie',
  'set-cookie',
  'x-csrf-token',
  'jwt',
  'apikey',
  'privatekey',
  'rsaprivatekey',
  'webhooksecret',
]);

/**
 * Recursively redacts sensitive fields before writing any object to logs.
 */
export function redactSensitive(value, depth = 0) {
  if (depth > 6) return '[MAX_DEPTH]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (value.startsWith('Bearer ')) return 'Bearer [REDACTED]';
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitive(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export const logger = {
  info(message, meta) {
    if (process.env.NODE_ENV === 'test') return;
    console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'info', message, ...(meta ? { meta: redactSensitive(meta) } : {}) }));
  },
  warn(message, meta) {
    if (process.env.NODE_ENV === 'test') return;
    console.warn(JSON.stringify({ ts: new Date().toISOString(), level: 'warn', message, ...(meta ? { meta: redactSensitive(meta) } : {}) }));
  },
  error(message, meta) {
    if (process.env.NODE_ENV === 'test') return;
    console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'error', message, ...(meta ? { meta: redactSensitive(meta) } : {}) }));
  },
};
