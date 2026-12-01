# Elhamshary Pi Pioneer Counter — Cloudflare Worker Deploy Guide (Before Dec 19, 2026)

1. **Create KV Namespace:**
   ```powershell
   cd D:\OMAR_OS_HUB\04_PI_APPS\pi_pioneer_worker
   npx wrangler kv namespace create PI_PIONEERS_KV
   ```
   Copy the generated `id` into `wrangler.toml`.

2. **Set Read Sync Secret (for local `pi_pioneer_counter.py --pull-worker`):**
   ```powershell
   npx wrangler secret put SYNC_READ_TOKEN
   ```

3. **Deploy to Cloudflare (Free Tier):**
   ```powershell
   npx wrangler deploy
   ```

4. **Wire into the 5 Pi Apps & Local Hub:**
   - Update `PI_LOGIN_COUNTER_SNIPPET.html` / each app's `initPiAuth()` to `fetch("https://<worker-subdomain>.workers.dev/api/pioneer-login", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ appKey, accessToken: auth.accessToken }) })`.
   - Pull verified pioneers locally anytime:
     ```powershell
     python D:\OMAR_OS_HUB\01_SCRIPTS\pi_pioneer_counter.py --pull-worker "https://<worker-subdomain>.workers.dev" --token "<SYNC_READ_TOKEN>"
     ```
