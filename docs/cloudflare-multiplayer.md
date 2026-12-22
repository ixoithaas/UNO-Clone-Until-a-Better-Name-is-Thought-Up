# Cloudflare multiplayer setup

The multiplayer UI is hosted with the existing static site. A Cloudflare Worker and one Durable Object per room provide the real-time lobby and authoritative game state. The Worker keeps the complete deck and all hands server-side; each connected player receives only their own hand and public card counts.

## Deploy the Worker

1. Create or sign in to a Cloudflare account with Workers and Durable Objects available.
2. From this repository, authenticate Wrangler in a trusted terminal:

   ```sh
   npx wrangler login
   ```

3. Deploy the Worker and its Durable Object migration:

   ```sh
   npm run worker:deploy
   ```

4. Copy the `workers.dev` URL Wrangler reports, for example `https://wild-rush-multiplayer.<your-subdomain>.workers.dev`.
5. Check the deployment with `https://<worker-url>/health`.

No domain, Firebase project, service-account key, or Worker secret is needed for this setup. Do not commit Cloudflare API tokens. The room token returned to a browser is an individual player's session credential; it is not a Worker deployment credential.

## Connect GitHub Pages

In the GitHub repository, open **Settings → Secrets and variables → Actions → Variables**, create a repository variable named `VITE_MULTIPLAYER_API_URL`, and set it to the Worker URL. The Pages workflow injects this public URL during the next build. The app remains in local/single-player mode when the variable is unset.

For local development against a deployed Worker, copy `.env.example` to `.env.local` and fill in the Worker URL. `.env.local` is ignored by Git. To run the Worker locally instead, start `npm run worker:dev` in one terminal and `npm run dev` in another; Vite proxies `/api` requests and WebSockets to the local Worker.

## Current lobby/game behavior

- Rooms use a seven-character join code and support two to four players.
- The host chooses room capacity; guests can mark themselves ready; only the host can start.
- Each game randomly selects a virtual dealer. The opening card determines the first turn; Reverse starts at the dealer and reverses direction, while Skip/Draw 2/Draw 4 apply their opening effects before play continues clockwise. Opening Wild and Draw 4 color choices are made by the appropriate player.
- The current rules are classic Crazy Power Rush rules. Additional house-rule settings are not implemented yet.
- Game actions are checked and applied by the Durable Object. WebSocket updates are event-driven rather than polled.
- A Durable Object stores the full game state, but each snapshot contains only the viewer's hand plus public game state and opponent hand counts.

Cloudflare quotas and plan limits can change. Check the account's current Workers and Durable Objects usage before inviting more players or relying on a particular free-tier allowance.
