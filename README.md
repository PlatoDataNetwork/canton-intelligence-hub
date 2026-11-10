# Canton Intelligence Hub

Project name: "Canton Infiniti" (Canton Intelligence — Ecosystem Command Center).

I am attaching a finished, self-contained static web app as four files. Do NOT redesign it, rewrite it, or convert it to React components. Host it byte-for-byte:

1. Copy the attached files, unchanged, to:
   - public/canton/index.html   (attached index.html)
   - public/canton/app.js       (attached app.js)
   - public/canton/data/registry.json  (attached registry.json)
   - public/canton/data/github.json    (attached github.json)
   The app loads "app.js?v=3", "data/registry.json" and "data/github.json" with relative paths, so that folder layout must be exact. Do not minify, reformat, truncate or summarise the JSON files — they are about 2 MB and 3 MB and must be copied whole.

2. Make the site's index route render only a full-viewport iframe (100vw x 100vh, no border, no margin, no scrollbars on the outer page) whose src is "/canton/index.html". Set the document title to "Canton Intelligence". Dark background #0b0b0c on the outer page so there is no white flash.

3. No backend, no database, no auth, no extra pages, no extra dependencies. Do not publish the project.

When done, confirm the four files exist at those paths with their byte sizes.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/0010867a-6723-40dc-979c-6835a3042bf7).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
