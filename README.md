# The Keeler Property

Website for The Keeler Property, a wedding and event venue in Jacksonville, Florida.

Plain HTML, CSS and JavaScript. No build step: GitHub Pages serves the `main` branch as it is.

## Preview it locally

    python3 -m http.server 4173

Then open http://localhost:4173.

## Before moving to another domain

- **Tour form:** set `data-endpoint` on the `#ask` form in `index.html` to a form service URL that accepts JSON. Until then the form writes an email for the visitor to send.
- **Share preview:** change the `og:url` and `og:image` addresses in `index.html`.

## Files

- `index.html`: the whole page
- `css/style.css`: styles
- `js/gl.js`: the pond, the walk down the aisle and the 360 viewer
- `js/main.js`: scrolling, tour, pricing and form
- `assets/`: photos and 360s
