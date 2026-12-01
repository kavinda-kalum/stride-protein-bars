STRIDE Protein Bars: website

Pages
  index.html     main page: 3D flavour carousel, Inside, Grab a bag, Build your 3 pack
  cart.html      cart: change quantities, remove items, quick-add bars, delivery and total
  checkout.html  checkout: contact, Sri Lankan delivery address (25 districts), payment, order confirmation

Files
  style.css / script.js   main page styles and behaviour
  shop.css               cart and checkout styles
  store.js               the shared cart (saved in the visitor's browser), prices and flavours
  cart.js / checkout.js  cart and checkout behaviour
  assets/                logo, wrapper sprite sheet, fonts, three.js, Lenis

Prices (Sri Lankan rupees, placeholders): edit them in store.js
  bar Rs 899, 3-pack Rs 2,250, delivery Rs 350, free delivery over Rs 5,000
  The main page text also shows Rs 899 / Rs 2,250 / Rs 447: edit those in index.html and script.js.

Checkout is a demo: orders are kept only in the visitor's browser and no payment is taken.
To take real orders, connect the form to a backend or a service (for example email, Google Sheets or PayHere).

Run locally with a web server (double-clicking index.html will not work):
  python -m http.server 8000   then open http://localhost:8000
Or upload everything to GitHub Pages: Settings > Pages > Deploy from a branch > main / (root).
