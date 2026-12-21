# Parallax docs

## Routes and links

- `/` is the landing page. The introduction is `/docs/` (source: `docs/intro.md`), not `/docs/intro`. Other files under `docs/` use `/docs/<folder>/<filename>` without `.md` or a trailing slash; for example, `/docs/getting-started/quickstart`.
- Link to the public path, even from Markdown. For a section, copy the fragment from the rendered heading link, e.g. `/docs/getting-started/quickstart#2-create-an-agent`. Keep existing heading IDs and public URLs when editing or moving content. The sidebar order comes from `sidebars.ts`.
- `/robots.txt` advertises `/sitemap.xml`. The Starlight pages also link to `/sitemap-index.xml`, which in turn links to `/sitemap-0.xml`; keep both while those links exist. `/llms.txt` lists the docs; `/llms-full.txt` is the combined text. These exports come from the same Markdown collection as the pages. Checked-in assets live in `static/`.
- The Netlify config redirects `/404.html` to the legacy `/404` page. Unknown paths still return HTTP 404 and render the built error document. Astro preview does not apply the Netlify redirect or MIME overrides.

## Local checks

From the workspace root, use Node `24.20.0` and pnpm `10.11.0` with the root lockfile:

```sh
pnpm install --frozen-lockfile
pnpm --filter docs start --port 4321
pnpm --filter docs build
pnpm --filter docs serve --port 4322
```

`start` watches the original Markdown; `serve` previews `apps/docs/build` without watching. Both bind to `127.0.0.1`. Do not edit generated files. The retired Docusaurus source is retained for reference; Starlight does not build from it.

To check Astro and TypeScript without adding a production dependency, run `pnpm exec astro sync` in `apps/docs`, then run `astro-check` from a separate tool install (`@astrojs/check@0.9.6` with `typescript@5.9.3`).

`apps/docs/netlify.toml` is the docs host config. Test Netlify Build and Serve separately from Astro preview, using the checked-in config, an unlinked workspace, `--offline`, and a loopback-only network sandbox. Do not use a linked site or deploy from this candidate.
