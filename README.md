# inkptp.github.io

Personal portfolio of Pratinporn "Ink" Insorn: enterprise networking, Ansible automation and Cisco infrastructure.

Static site, no build step: `index.html`, `css/style.css`, `js/main.js`. Motion uses [GSAP](https://gsap.com/) + ScrollTrigger and [Lenis](https://lenis.darkroom.engineering/) from jsDelivr. Without them (or with reduced motion on) every section still renders.

## Run locally

```sh
python -m http.server 8080
# open http://localhost:8080
```

## Deploy

`.github/workflows/deploy.yml` publishes the repository root to GitHub Pages on every push to `main` (or manually from the Actions tab). In the repository settings, Pages → Build and deployment → Source must be set to **GitHub Actions**. Live at https://inkptp.github.io.

## SEO

- `index.html` head: canonical URL, Open Graph and Twitter card tags, and `ProfilePage`/`Person` JSON-LD (job, education, certifications, LinkedIn and GitHub as `sameAs`).
- `assets/og.png`: 1200×630 link preview.
- `robots.txt` and `sitemap.xml`. Bump `<lastmod>` in the sitemap and `dateModified` in the JSON-LD when content changes.
- The certificate PDFs are blocked from crawling in `robots.txt`.

## Palette

| Name   | Hex       |
| ------ | --------- |
| Cream  | `#FFF3E7` |
| Blush  | `#EECAC1` |
| Sage   | `#527553` |
| Forest | `#3C4D3E` |
