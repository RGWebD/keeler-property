# The Keeler Property

Website for The Keeler Property, a wedding and event venue in Jacksonville, Florida.

The idea: the site is an evening at the covered bridge. The lights come on, you walk through, and every page is another place on the property.

Plain HTML, CSS and JavaScript. No build step: GitHub Pages serves the `main` branch as it is.

## Preview it locally

    python3 -m http.server 4173

Then open http://localhost:4173.

## Going back to the one-page version

It is saved as the tag `one-page-version`. To look at it: `git switch --detach one-page-version`.

## Before moving to another domain

- **Tour form:** set `data-endpoint` on the `#ask` form in `tour.html` to a form service URL that accepts JSON. Until then the form writes an email for the visitor to send.
- **Addresses:** every page has `canonical`, `og:url` and `og:image` addresses near the top. `index.html` also has them in its structured data.
- **404 page:** change `<base href="/keeler-property/">` in `404.html` to `/`.

## Files

- `index.html`: the walk through the bridge and the six doors
- `property.html`, `weddings.html`, `photos.html`, `pricing.html`, `celebrations.html`, `questions.html`, `getting-here.html`, `tour.html`
- `sitemap.xml`: the list of pages for search engines (full addresses, so change them with the domain)
- `404.html`: shown for addresses that don't exist
- The top bar, menu and footer are repeated on every page, so change them everywhere.
- `css/style.css`: styles, with the colors and fonts at the top
- `js/gl.js`: the walk, the water and the 360 viewer
- `js/main.js`: intro, scrolling, tour, gallery, pricing and form
- `assets/fonts/`: Rosarivo and Alegreya Sans, both under the SIL Open Font License
- `assets/img/`, `assets/pano/`: photos and 360s
- `assets/gallery/`: gallery photos, each with a small `-t` version. To add one, copy an existing `<li>` in `#gal` in `photos.html` and set its `data-cat`.
