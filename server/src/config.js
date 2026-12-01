import { readFileSync } from 'node:fs';
import { normalizeEmail } from './validate.js';

// Each secret can come from NAME or, for docker compose `secrets:`, NAME_FILE.
function fromEnvOrFile(env, name) {
  const file = env[`${name}_FILE`];
  return (file ? readFileSync(file, 'utf8') : env[name] || '').trim();
}

export function loadConfig(env = process.env) {
  const jwtSecret = fromEnvOrFile(env, 'JWT_SECRET');
  if (jwtSecret.length < 32 || /changeme/i.test(jwtSecret)) {
    throw new Error('JWT_SECRET (or JWT_SECRET_FILE) must hold at least 32 random characters (see .env.example)');
  }
  const production = env.NODE_ENV === 'production';
  return {
    port: Number(env.PORT) || 3000,
    databaseUrl: fromEnvOrFile(env, 'DATABASE_URL') || (production ? null : 'pglite://memory'),
    jwtSecret,
    // Cookies are Secure unless explicitly turned off for plain-http local runs.
    cookieSecure: env.COOKIE_SECURE != null ? env.COOKIE_SECURE !== '0' : production,
    publicDir: env.PUBLIC_DIR || null,
    // How many proxy hops to trust for the client IP (rate limits, Origin check).
    // Fail-safe default 0: trusting a hop that is not there lets a client spoof
    // X-Forwarded-For and mint a fresh rate-limit budget per request. The
    // docker-compose deployment sets TRUST_PROXY=1 because Caddy is in front.
    trustProxy: env.TRUST_PROXY == null ? 0 : Number(env.TRUST_PROXY),
    // Who may create an account. A personal server should close signup
    // (SIGNUP_ENABLED=0) or list its users, or any stranger can claim the
    // per-account quota over and over. Existing accounts always log in.
    // In production a missing setting means closed: an image run without its
    // config must not hand out accounts.
    signupEnabled: production ? env.SIGNUP_ENABLED === '1' : env.SIGNUP_ENABLED !== '0',
    allowedEmails: (() => {
      const list = String(env.ALLOWED_EMAILS || '').split(',').map(normalizeEmail).filter(Boolean);
      return list.length ? list : null;
    })(),
    // Set by fly.toml, where no Caddy sits in front: the app sends HSTS itself,
    // reads the client address from the platform header (Fly-Client-IP) and
    // writes one JSON line per request. Off under compose, where Caddy does all three.
    hsts: env.HSTS === '1',
    clientIpHeader: (env.CLIENT_IP_HEADER || '').trim().toLowerCase() || null,
    accessLog: env.ACCESS_LOG === '1' ? (line) => console.log(line) : null,
  };
}
