# Industrial Products Plus website

A rebuild of [ipp-usa.com](https://www.ipp-usa.com/) with the same content and features, in the same design system as the California Wire Products site.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm test         # cart, shop filter, form and catalog checks
npm run build    # static site in dist/
```

Needs Node 22.23.4 or newer.

## What's here

| Page | Address | Old Wix address (redirects) |
| --- | --- | --- |
| About (home) | `/` | `/` |
| Projects, with a photo viewer | `/projects/` | `/projects-7` |
| Shop: categories, filters, sorting | `/shop/`, `/shop/equipment/` … | `/category/…` |
| Product: photos, video, options, quantity, add to cart | `/products/<name>/` | `/product-page/<name>` |
| Cart and order form | `/cart/` | `/cart-page` |
| Design & Quote: 3D creator for pallet racks, shelving and mezzanines | `/design/` | new |
| Blog with search, and posts | `/blog/`, `/blog/<name>/` | `/blog`, `/post/<name>` |
| Contact form | `/contact/` | `/contact-8` |
| FAQs with topics and search | `/faqs/` | `/faqs` |
| Privacy, terms, refund policy | `/privacy-policy/` … | `/english-…` |

- `src/data/products.json`: the 30 shop products. Photos are in `src/assets/products/`.
- `src/data/faqs.json`: FAQ topics and answers.
- `src/content/blog/`: one Markdown file per post.
- `src/data/site.ts`: phone, address, menu and social links.
- `public/docs/`: brochures and the terms PDF. `public/video/`: product videos.

## Design & Quote creator

`/design/` lets a visitor size a product, see it in 3D and get an estimated price. It covers three products:

| Product | What the visitor chooses |
| --- | --- |
| Pallet rack | Upright width 36, 42 or 48 in. Height 10 to 30 ft. Z or X bracing. Bays, beam length, beam levels, wire decking. |
| Shelving | Height 6, 8, 10 or 12 ft. Width 36 or 48 in. Depth 12, 18 or 24 in. X braces or solid panels. Shelves and units. |
| Mezzanine | Height 8 to 16 ft, width 10 to 60 ft, length 10 to 100 ft. Which side the stairs are on, and where their landing joins the deck. Optional pallet gate. |

- **Pallet rack prices come from IPP's supplier quick-ship list** (September 2024), raised 3% because the list is old. Shelving and mezzanine prices are still rough market estimates. All of them are in `src/scripts/creator/prices.js`, with the source of each number.
- The rack takes a pallet length from 40 in (standard) to 6 ft, measured along the beam, and says how many fit on a level and in the whole rack. Longer pallets go in sideways, because the uprights stop at 48 in deep.
- "Request this quote" emails every setting the customer chose and every part with its quantity, unit price and line total.
- `src/scripts/creator/products.js`: the sizes on offer, the parts list and the price of each design.
- `src/scripts/creator/geometry.js`: the pieces of each 3D model and its dimension lines, built to match the photos in the brochures in `public/docs/`. `scene.js` draws them with three.js.
- The mezzanine stairs climb beside the deck to a small landing on its own legs, with open treads and yellow handrails.
- The home page opens with a Design & Quote button and a section linking to each product in the creator.
- The page is full screen, without the site header and footer (`bare` on the `Base` layout). "Back to site" leaves it.
- "Request this quote" sends the parts list and total through the same form handling as the rest of the site.

## Posting the site

The site is plain static files, so any static host can serve it.

1. Run `npm install`, then `npm run build`. The finished site is the `dist/` folder.
2. Upload `dist/` to the host, or point the host at this repository with build command `npm run build` and output folder `dist`.
3. Point `www.ipp-usa.com` at the host. The old Wix addresses are already redirected by pages inside `dist/`.

Before or soon after it goes live:

- **Forms:** set `PUBLIC_FORM_ENDPOINT` when building so the forms send without opening the visitor's email app. See Forms below.
- **Creator prices:** pallet rack totals use the supplier list plus 3%. Shelving and mezzanine totals are market estimates until IPP has prices for them. The page labels every total as an estimate.
- **Card payment:** not connected. The cart sends an order request.

## Forms

The quote, contact, newsletter and order forms share `src/scripts/forms.js`.

- With `PUBLIC_FORM_ENDPOINT` set when building, each form posts JSON to that address.
- Without it, the visitor's email app opens with the message addressed to sales@industrialproductsplus.com.

## Not carried over from Wix

- Card payment at checkout. The cart sends an order request instead. Taking payment needs a payment provider account.
- Promo codes, blog views, likes and comments, which were Wix services.
- The Shipping Policy and Accessibility Statement pages, which were unfilled Wix templates and weren't linked from the site.
