# Click’airouan — In-Store Café Menu & Separate Mobile Admin

Mobile-first and desktop-responsive dine-in café menu for **Click’airouan**, built from the full menu extracted from `e-shkoon.com/cart/menu/MTkIluIAy` (14 categories, 111 items with exact photos, prices, descriptions, and ingredients) and styled with Click’airouan’s brand colors and logo.

## Hosting Architecture

1. **Client Menu (`https://clickkairouan.vercel.app`)**
   - Customer-only dine-in experience (table selector / QR table links like `/?table=04`, interactive detail sheet, extras, slide-to-order cart, and pull-to-tear thermal receipt).
   - Contains **no Admin link or Admin route**.
2. **Separate Admin Studio (`https://clickkairouan-admin.vercel.app`)**
   - Dedicated hosting built with `VITE_APP_MODE=admin`.
   - PIN-protected mobile dashboard (default PIN: `1234`, changeable in *Réglages*) to edit every item, price, description, photo (including phone camera/gallery uploads), category, availability, and live table orders.
3. **Shared Cloud Persistence (Vercel Blob)**
   - Both sites share the same `clickkairouan-db` Vercel Blob store (`BLOB_READ_WRITE_TOKEN`), so any change made in Admin immediately updates the live Customer Menu.

## Local Development

```bash
npm run dev     # Starts Express API (port 3001) + Vite dev server (port 5173)
npm run build   # Builds production bundle
npm start       # Serves built bundle + local JSON API on port 3001
```
