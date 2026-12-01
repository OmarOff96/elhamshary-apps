// Cloudflare Worker — Elhamshary 5-App Real Pi Pioneer Counter (Zero Spoofing)
// Verifies Pi accessToken directly against https://api.minepi.com/v2/me before counting.

const ALLOWED_APPS = new Set([
  "goldkingriskcalc1304",
  "goldmastertradej8726",
  "halastoredigital2576",
  "kidsplanetstorie6720",
  "egyptsmartdealsc1786",
  "goldking.pi",
  "goldmaster.pi",
  "halastore.pi",
  "dodostore.pi",
  "amazonegypt.pi",
]);

function corsHeaders(origin) {
  const allow =
    origin &&
    (origin === "https://omaroff96.github.io" ||
      origin.endsWith(".pages.dev") ||
      origin.endsWith(".omar-elhamshary96.workers.dev") ||
      origin.endsWith(".netlify.app") ||
      origin.endsWith(".pi") ||
      origin.includes("localhost"))
      ? origin
      : "*";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Content-Type": "application/json; charset=utf-8",
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const headers = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if ((request.method === "GET" || request.method === "HEAD") && (url.pathname === "/health" || url.pathname === "/")) {
      const body = request.method === "HEAD"
        ? null
        : JSON.stringify({ ok: true, service: "elhamshary-pi-pioneer-counter", apps_configured: 5, kv_bound: Boolean(env.PI_PIONEERS_KV) });
      return new Response(body, { status: 200, headers });
    }

    if (request.method === "POST" && url.pathname === "/api/pioneer-login") {
      let body;
      try {
        body = await request.json();
      } catch {
        return new Response(JSON.stringify({ error: "invalid_json" }), { status: 400, headers });
      }
      const appKey = String(body.appKey || "").trim();
      const accessToken = String(body.accessToken || "").trim();
      if (!ALLOWED_APPS.has(appKey) || !accessToken) {
        return new Response(JSON.stringify({ error: "invalid_app_or_token" }), { status: 400, headers });
      }

      // Verify pioneer token directly with official Pi Platform API
      const piRes = await fetch("https://api.minepi.com/v2/me", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!piRes.ok) {
        return new Response(JSON.stringify({ error: "pi_auth_verification_failed" }), { status: 401, headers });
      }
      const piUser = await piRes.json();
      const username = String(piUser.username || "").trim();
      const uid = String(piUser.uid || username).trim();
      if (!username || !uid) {
        return new Response(JSON.stringify({ error: "missing_pi_identity" }), { status: 422, headers });
      }

      const listKey = `app_users:${appKey}`;
      const rawList = await env.PI_PIONEERS_KV.get(listKey);
      const users = rawList ? JSON.parse(rawList) : {};
      const now = new Date().toISOString();
      if (!users[uid]) {
        users[uid] = { username: username.startsWith("@") ? username : `@${username}`, first_seen: now, last_seen: now, hits: 1 };
      } else {
        users[uid].last_seen = now;
        users[uid].hits = (users[uid].hits || 1) + 1;
      }
      await env.PI_PIONEERS_KV.put(listKey, JSON.stringify(users));

      const uniqueCount = Object.keys(users).length;
      return new Response(
        JSON.stringify({ ok: true, appKey, username: users[uid].username, unique_pioneers: uniqueCount, goal: 5 }),
        { status: 200, headers }
      );
    }

    if (request.method === "GET" && url.pathname === "/api/pioneer-stats") {
      const auth = request.headers.get("Authorization") || "";
      if (!env.SYNC_READ_TOKEN || auth !== `Bearer ${env.SYNC_READ_TOKEN}`) {
        return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers });
      }
      const listed = await env.PI_PIONEERS_KV.list({ prefix: "app_users:" });
      const apps = {};
      for (const k of listed.keys) {
        const appName = k.name.replace("app_users:", "");
        const users = JSON.parse((await env.PI_PIONEERS_KV.get(k.name)) || "{}");
        apps[appName] = Object.values(users);
      }
      return new Response(JSON.stringify({ ok: true, apps }), { status: 200, headers });
    }

    return new Response(JSON.stringify({ error: "not_found" }), { status: 404, headers });
  },
};
