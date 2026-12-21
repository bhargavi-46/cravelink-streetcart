# Swiggy Campus: CraveLink × StreetCart

Student prototype for Swiggy's Food for Thought Challenge 2.0. It runs on made-up sandbox data and is not a Swiggy product. The competition rules don't allow sharing it publicly without Swiggy's approval, so lock the hosted sites before submitting.

## Run it

    npm install
    npm run build
    npm start

Open http://localhost:3000. Use `npm run dev` while editing.

## Demo keys

| Key | Does |
| --- | --- |
| 1, 2, 3 | Start a scenario |
| N or → | Play the next step |
| I | Show or hide the inspector |
| R | Restart |
| Ctrl or Cmd + . | Hide the controls for recording |

You can also ignore the script and use the phone by hand.

1. **Reel to order** (Diu 362520): Reel, two dishes, Instamart not served, local side, StreetCart, order.
2. **Photo to kettle** (Bengaluru 560034): photo, full kitchen, Kettle only swaps, Instamart basket, order.
3. **Three roommates** (Diu 362520): ₹636 on three carts against ₹537 on one StreetCart, cold item picked up last.

## What is real and what is simulated

- **MCP calls** use Swiggy's documented tool names, arguments and response shapes. Sandbox mode answers them on the device.
- **StreetCart bundling, the 400 m check and prep timing** are our own layer. Swiggy's MCP allows one restaurant per cart and returns no shop coordinates, so these steps would run inside Swiggy.
- **The Instamart gate** comes from a failed product search, because there is no serviceability tool.
- **Shops, prices, fees and times** are invented. The two inputs under "What Swiggy keeps per room" are guesses you can change.
- **Photos** are shortlisted by colour, then the student picks the dish. No image recognition runs.
- **Reel links** outside the samples can't be read, so the app asks which dish it is.

## Live search

Copy `.env.example` to `.env.local`, set `SWIGGY_MCP_PROXY_URL`, restart, then choose Live search in the top bar. Only searches go live. The server refuses cart and order tools, so a demo can't place a real order. If a live call fails, the sandbox answers and both attempts show in the trace.

## Deploy it

The password is controlled by `LOCKED` in `proxy.ts`. It is `false` now, so anyone with the link can open the site. Set it to `true` and push to ask for the password.

When locked, both hosts need `SITE_PASSWORD`. Until it is set, the hosted site answers "This site is closed". When the browser asks to sign in, type any username and that password.

- **Vercel**: import the GitHub repo, add `SITE_PASSWORD` under Environment Variables, deploy.
- **Render**: New, Blueprint, pick the repo. It reads `render.yaml` and asks for `SITE_PASSWORD`.

## Where things are

- `lib/plan.ts`: fees, route order and prep timing
- `lib/parse.ts`: Hinglish parser
- `lib/mcp/`: client, sandbox and response shapes
- `lib/store.ts`: app state and the three scenarios
- `data/`: shops, dishes, recipes and samples
- `components/`: phone screens, director bar and inspector
