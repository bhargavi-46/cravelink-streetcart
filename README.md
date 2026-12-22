# CraveLink × StreetCart

Student prototype for Swiggy's Food for Thought Challenge 2.0. It is not a Swiggy product. The competition rules don't allow sharing it publicly without Swiggy's approval, so lock the hosted sites before submitting.

**CraveLink** turns something you saw into something you can eat. Paste a link to a Reel, Short or food page, drop a photo or a saved video, type it with typos, or say it in English, Hindi or a mix. The app works out the dish and finds it near any pincode, town or college in India, or lists the ingredients if you'd rather cook.

**StreetCart** takes up to five people's cravings and looks for shops within 400 m of each other, so one rider can collect everything. It picks the shop best known for each dish, plans the stops and tells each kitchen when to start. Any dish's shop can be swapped.

**Swiggy Vault** is for students eating alone. On a buy-one-get-one deal, switch on “Bank the extra” in the cart: you eat one now and the second becomes a 14-day token with a QR code. Redeem it later (with an optional drink), or send it to a friend on WhatsApp; the gift travels inside the link. Offers are samples on real nearby shops.

The look is white, ink and orange, in light and dark (following the phone's setting, with a switch in the header). On a laptop, the phone icon in the header shows the app inside a phone frame next to the How it works log, for demo videos.

## Run it

    npm install
    npm run build
    npm start

Open http://localhost:3000. Use `npm run dev` while editing.

## A good demo

1. Paste a YouTube Short about food into the box. Add a second dish if the video shows only one.
2. Change the place at the top to a busy pincode such as 560034.
3. Press **Plan the trip** to see the shops, the street route and the fees.
4. Put it in one cart and place a test order to watch the rider move.
5. Open **How it works** at the bottom of the page to show each step and the matching Swiggy tool call.

## What is real and what is estimated

| Part | Where it comes from |
| --- | --- |
| Places and pincodes | India Post pincode data and OpenStreetMap |
| Shops, their names and distances | OpenStreetMap, looked up live |
| Map and street route | OpenFreeMap and OSRM |
| Link titles, captions and pictures | The page itself, or YouTube's public preview |
| Dish photos | Wikimedia Commons, credited at `/credits` |
| **Menus** | **Guessed** from the shop's name and type. Each result says "Known for this", "Likely on the menu" or "Menu not known" |
| **Prices, fees and times** | **Estimates**, shown with `~` |
| **Orders** | **Tests.** Nothing is charged and no shop is contacted |

Things it can't do:

- Swiggy's own menus and prices need partner access, so the app links to a Swiggy search instead.
- Private Instagram posts can't be read. The app asks which dish it is.
- It doesn't recognise food inside a photo. It reads the file name and any words that came with the picture, and asks if those don't say.
- One rider for several shops isn't something Swiggy's tools offer today. That step would run inside Swiggy.

## Try Swiggy live

Copy `.env.example` to `.env.local`, set `SWIGGY_MCP_PROXY_URL` and restart. Then open **How it works** and choose **Try Swiggy live**. Only searches go live. The server refuses cart and order tools, so a demo can't place a real order.

## Deploy it

The password is controlled by `LOCKED` in `proxy.ts`. It is `false` now, so anyone with the link can open the site. Set it to `true` and push to ask for the password.

When locked, both hosts need `SITE_PASSWORD`. Until it is set, the hosted site answers "This site is closed". When the browser asks to sign in, type any username and that password.

- **Vercel**: import the GitHub repo, add `SITE_PASSWORD` under Environment Variables, deploy.
- **Render**: New, Blueprint, pick the repo. It reads `render.yaml` and asks for `SITE_PASSWORD`.

## Where things are

- `app/api/`: link reader, picture loader, place search, nearby shops, dish photos and the Swiggy connection
- `lib/parse.ts`: finds dishes in captions, typed words and speech
- `lib/shops.ts`: decides which shops may sell a dish
- `lib/plan.ts`: fees, route order and kitchen timing
- `lib/mcp/`: Swiggy tool names, arguments and response shapes
- `lib/store.ts`: app state
- `data/catalogue.ts` and `data/cousins.ts`: about 300 dishes. Anything else still works as its own dish
- `components/lovable/crave-app.tsx` and `app/crave.css`: the main page and its look
- `lib/lovable/match.ts`: finds a dish for each thing asked for, forgiving typos
- `components/`: the screens of the first design, at `/classic`
- `scripts/photos.mjs`: downloads the dish photos and their credits
