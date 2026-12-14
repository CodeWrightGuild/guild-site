# What the site expects from the pay server

All routes are POST with JSON, reached via tunnels.json.

| Route | Body | Reply |
|---|---|---|
| `/api/create-order` | `{product, tier, credential?, guest?, currency, servers?, speed?}` | `{id, claim?}`. Signed-in orders are tied to the verified account. Guest orders require `guest:true`; the server returns a one-order random `claim` ticket. `servers` is optional (tier base 1/2/5/10, max 25). `speed` is a supported verdict window in seconds (0 = instant). Both add-ons are validated and priced server-side. |
| `/api/capture-order` | `{orderID, credential}` | `{status:"COMPLETED", id}`. Credential is used so the licence is assigned to the signed-in account. Capture can also arrive via webhook. |
| `/api/order-status` | `{credential, orderID}` | `{status, licence?, servers?, speed?}`. A guest claim ticket can read only the order whose ID is embedded in that ticket. |
| `/api/purchases` | `{credential}` | `{purchases:[{product,tier,date,order,status,licence,servers?,…}]}` — `servers` is the server count and `speed` is the purchased verdict window in seconds (0 = instant). |
| `/api/perks` | `{credential}` | `{perks:[{name,value}]}` |
| `/api/request-invoice` | `{tier, credential, currency, servers?}` | `{status:"INVOICE_SENT"}` (optional). Same `servers` rules as create-order. |
| `/api/quote` | (GET) | Per-currency tier prices **plus** `extra_server` and `<tier>_base_servers` per tier, so the site can show the per-server breakdown without doing currency math itself. |

## Order lifecycle (server side)
1. `create-order` → store row `pending` (order id, account, tier, currency, amount, product).
2. Server waits until PayPal says paid: browser capture and/or `PAYMENT.CAPTURE.COMPLETED` webhook
   (also re-checks any `pending` order against PayPal's Orders API every 15 s).
3. When paid: mark done, generate the licence key, store it, apply the tier's perks.
   **The licence is delivered only via the dashboard** (no customer email).
4. `order-status` / `purchases` then return `status:"paid"` **and** `licence:"..."`.

`order-status` returns `pending`, `paid`, or `failed`.
If `/api/order-status` answers 404 the site falls back to reading `/api/purchases` for that order id.

## Important fix for the dashboard
`/api/purchases` and `/api/order-status` **no longer filter by LIVE vs SANDBOX mode**.
A purchase made in sandbox will still appear on the dashboard when the server is in live mode (and vice versa).
Previously the strict mode filter was the most common reason the dashboard showed "no products" after a successful payment.

## Front end behaviour
- Checkout: PayPal Buttons appear without website sign-in. The browser uses a random order-specific claim ticket to poll until the licence arrives, then shows Copy and Save .txt actions. Guest licences are owned by the verified PayPal payer email.
- Dashboard: shows each product with its licence (masked, Reveal/Copy) and perks; while any order is unpaid or has no licence yet it refreshes every 5 s.


## Current catalogue product

The active product identifier is `AegisScan`; licence file mappings use IDs such as `AegisScan-Starter` or `AegisScan-Network`. The previous product URL remains only as a redirect to `aegis-scan.html` so old bookmarks do not break.
