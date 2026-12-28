# The Upario website

The page for customers, a desktop and office apps people can try in their browser, and the admin page for licence keys. It runs on Netlify at https://upario.netlify.app, admin at `/admin/`.

| Folder | What it is |
| :-- | :-- |
| `public/` | The page for customers and the admin page |
| `netlify/functions/`, `netlify/lib/` | The licence key service: signing in, making keys, turning them off and on, locking each to one computer, price and trial |
| `build.mjs` | Puts `public/`, the desktop (`../preview`) and the office apps (`../office`) together in `dist/` |
| `dev.mjs`, `test.mjs`, `test-shop.mjs` | The website on your own computer with a test store, and its checks. The shop is tested with a stand-in for Stripe |

```
npm install
npm test
npm run build && ADMIN_PASSWORD="a test password" npm run dev
```

## How a key reaches a computer

1. The admin page stores a fingerprint of the key in Netlify. The key itself is shown once and is stored nowhere.
2. Netlify calls the update site on Render (the deploy hook), which fetches `/api/keys`: the fingerprints of the keys that are on, the price and the trial.
3. The update site signs that list. Computers only believe a signed list, so somebody who breaks into the website cannot send them an update.

If the website does not answer, the update site keeps the list it already has.

## How a key is locked to a computer

`/api/activate` answers the computers themselves. The first one that sends a key gets it. The answer is signed, so it cannot be made up, and the computer keeps it to show without the internet.

- The signing key for these answers is made by the website itself and stays in Netlify's store. The update site tells computers which one is right, in its own signed file `lock.json`.
- For each key, the store holds the scrambled fingerprints of four parts, the model of the computer and its ID. It never holds the serial numbers.
- A buyer's name is not sent to any computer.

[What this means for you and your customers](../os/README.md#how-a-key-is-locked)

## How the shop sells a key

Stripe takes the payment on its own page. This website never sees a card number.

1. `/buy/` asks for 1, 3 or 10 computers, or another number, and sends the buyer to Stripe.
2. Stripe tells `/api/paid` when the money is there. The website checks Stripe's seal, asks Stripe about the order, and makes the keys. The page the buyer comes back to does the same, so a late message costs nobody their key, and no order gets keys twice.
3. The buyer sees the keys and the download on their order page. Its address keeps working, so the page asks them to save it or email it to themselves.
4. The admin page lists every sale. "Pay back" pays the buyer back in full at Stripe and turns the keys off. A payment that the buyer's bank takes back turns them off too.

The keys of an order are stored nowhere. They are worked out again each time from the order's secret number and a secret of the website, which stay in Netlify's store. Whoever has the address of an order page sees its keys, so treat it like a key.

### Opening the shop

1. Open an account at stripe.com. Under Settings, Emails, switch on "Successful payments", so buyers get a receipt.
2. On GitHub, make a fine-grained token for the repository `windows` that may only read Contents. It lets buyers download Upario while the repository is private.
3. Netlify, project `upario`, Environment variables, both marked as secret: `STRIPE_KEY` with the secret key from Stripe (start with the test key), `DOWNLOAD_TOKEN` with the token. Deploy again.
4. Admin page, Shop: save the price and an email address, press "Get ready to try it", and buy a key with Stripe's test card 4242 4242 4242 4242. Only you can buy while the test key is in.
5. Put the live key in `STRIPE_KEY`, deploy again and press "Open the shop".

The token runs out after the time you choose on GitHub. The Shop page says so when downloads stop working. Sales tax is not worked out here: ask somebody who knows the rules where you sell, or switch on Stripe Tax.

## Switching it on

This is done. Follow it again for a new website or a new update site. Until then, the admin page only offers a look around with sample keys.

1. Netlify, project `upario`, Environment variables: `ADMIN_PASSWORD`, at least 12 characters, marked as secret.
2. Render, `updraft-updates`, Settings, Deploy Hook: copy the address into Netlify as `RENDER_HOOK`, also as a secret.
3. Deploy the website again.
4. Put `"from": "https://upario.netlify.app/api/keys"` in `shop.json` on the branch `updates`. From then on the button "License keys" on GitHub sends you to the admin page, so there is only one list.
5. Remove the `X-Robots-Tag` line for `/*` in `netlify.toml` when Google may show the site.

Forgot the password? Set a new `ADMIN_PASSWORD` and deploy again. That also signs everyone out.
