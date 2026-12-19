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


---

# AegisScan (JAR checker): routes the page `aegis-scan.html` expects

All go through `tunnels.js` (role `pay`). The scan route is **not built into payserver yet**: it needs a small
scan gateway that checks the quota, saves the upload to a temp file, runs `jarguard scan <file> --json --delete`
(never executes the JAR), and replies. Prices are set by the order tiers `Single`, `Pack10`, `Pack40`, `Monthly`
(product `AegisScan`); each paid order creates a licence key worth N checks (Monthly = unlimited, fair use 200 per month).

| Route | Body | Reply |
|---|---|---|
| `POST /api/scan-quota` | JSON `{licence?}` | `{free_left, free_total, credits, unlimited?, until?, max_mb}` |
| `POST /api/scan` | **raw bytes** (`application/octet-stream`), optional header `X-Licence: <key>` | `{verdict:"clean"\|"suspicious"\|"malicious"\|"incomplete", score, summary, classes, deleted:true, findings:[{severity:"high"\|"medium"\|"low", kind, class, method, reason}], left:{free, credits, unlimited?}}` |

Status codes the page understands: `402` out of checks, `413` too big, `415` not a ZIP/JAR, `429` rate limited, `503` busy.
Rules for the server:
- Free checks are counted per client IP (use `CF-Connecting-IP` behind the tunnel). Take one check **only when the verdict is not `incomplete`**.
- CORS must allow the `X-Licence` request header (and answer the preflight `OPTIONS`).
- Limit the upload to `max_mb` (50 MB; quick tunnels cap request bodies at 100 MB), refuse anything not starting with `PK`, and delete the temp file in every case.
- Map jarguard exit codes: 0 clean, 1 suspicious, 2 malicious, 3 incomplete, 4 error (reply 500, no check used).
- Text in `reason` and `class` comes from the uploaded file: the page shows it as plain text, keep it that way.

Purchases reuse `create-order` / `capture-order` / `order-status` above. The page sends `{product:"AegisScan", tier, guest:true, currency:"USD"}`
and polls `order-status` with the claim ticket in `credential` (adjust if your guest flow expects a different field).

Open the page with `?demo` to see it with made-up results and no server.


## Scan feedback (stars + "was it right?") and the no-storage rule

| Route | Body | Reply |
|---|---|---|
| `POST /api/scan-feedback` | JSON `{stars?: 1-5, accurate?: "yes"\|"no"\|"unsure", verdict: "clean"\|"suspicious"\|"malicious"\|"incomplete"}` | `200` when saved (any 2xx is fine). A `404` makes the page say "Feedback is not switched on yet." |

- The page never sends a file, a file name or a licence key with feedback. Store the three fields and a timestamp only (a few bytes per row).
- Ignore anything outside those values and cap the body at 1 KB. Rate limit per IP.

**Nothing is kept.** The page promises that the upload is deleted as soon as the check ends and that no report is stored:
- Delete the temp file in every code path (success, error, timeout, client disconnect).
- Do not store the JSON reply. The only copy is the one in the visitor's browser (the "Save report" button).
- The only log is: time, client IP (for the free-check limit), verdict, licence id if any.
- Tip when disk space is tiny: write uploads to a RAM disk / tmpfs (or a small dedicated folder you wipe on start-up) so a crash can never leave samples lying around.

`score` in the `/api/scan` reply is no longer displayed. The "threat level" pips come from `verdict` plus whether any finding is `high`.
