# The meeting place

A small Cloudflare Worker that lets everyone on the island see each other. It passes positions between browsers, and remembers each gull's name, nest, chips and furniture. A gull is known only by a random key kept in its own browser.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/haphfles/Duby/tree/main/server)

1. Press the button, sign in to Cloudflare and GitHub, and deploy. The free plan is enough to start.
2. Copy the address it gives you, such as `https://duby.your-name.workers.dev`.
3. In the `index.html` of the island, find `<meta name="islands" content="">` and put the address between the quotes.

## Looking after the island

A nest whose owner has not been back for seven days comes down by itself. The gull keeps its name, chips and furniture and can build again. After thirty days away the gull is forgotten altogether, chips and all.

To see and remove nests yourself, choose a pass phrase of at least eight characters and store it in Cloudflare as a secret called `ADMIN` (Workers, duby, Settings, Variables and Secrets, Add, type Secret). Never put it in this repository. Then open the island with `#admin` on the end of the address and type it in.

Only the sites listed under `SITES` in `wrangler.jsonc` can join. Thirty gulls fit on one island; after that a second one opens.

To run it on your own computer: `npm install`, then `npm run dev`.
