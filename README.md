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
| Blog with search, and posts | `/blog/`, `/blog/<name>/` | `/blog`, `/post/<name>` |
| Contact form | `/contact/` | `/contact-8` |
| FAQs with topics and search | `/faqs/` | `/faqs` |
| Privacy, terms, refund policy | `/privacy-policy/` … | `/english-…` |

- `src/data/products.json`: the 30 shop products. Photos are in `src/assets/products/`.
- `src/data/faqs.json`: FAQ topics and answers.
- `src/content/blog/`: one Markdown file per post.
- `src/data/site.ts`: phone, address, menu and social links.
- `public/docs/`: brochures and the terms PDF. `public/video/`: product videos.

## Forms

The quote, contact, newsletter and order forms share `src/scripts/forms.js`.

- With `PUBLIC_FORM_ENDPOINT` set when building, each form posts JSON to that address.
- Without it, the visitor's email app opens with the message addressed to sales@industrialproductsplus.com.

## Not carried over from Wix

- Card payment at checkout. The cart sends an order request instead. Taking payment needs a payment provider account.
- Promo codes, blog views, likes and comments, which were Wix services.
- The Shipping Policy and Accessibility Statement pages, which were unfilled Wix templates and weren't linked from the site.
