// Keep the original PNGs and link to the full resolution files for review.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const root = 'qa-output/' + Number(process.env.QA_PORT ?? 3440)
const results = root + '/results'
const status = JSON.parse(readFileSync(results + '/.last-run.json', 'utf8')).status
const sections = {
  discovery: 'Discover and search',
  reader: 'Reader and Studio',
  library: 'Library and Arcs',
  account: 'Accounts, payments and uploads',
  layout: 'More screen sizes',
}
const captures = []
for (const dir of readdirSync(results)) {
  const match = /^(discovery|reader|account|library|layout)-[a-zA-Z0-9_-]+-(desktop|mobile)$/.exec(dir)
  if (!match) continue
  for (const file of readdirSync(results + '/' + dir)) {
    if (!/^[a-z0-9-]+\.png$/i.test(file) || file.startsWith('test-failed')) continue
    const title = file
      .slice(0, -4)
      .replace(/^(account|library|reader)-/, '')
      .replaceAll('-', ' ')
    captures.push({ section: match[1], device: match[2], title, href: 'results/' + dir + '/' + file })
  }
}
if (!captures.length) throw Error('No screenshots found. Run npm run qa first.')
captures.sort((a, b) => a.title.localeCompare(b.title) || a.device.localeCompare(b.device))
const html = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Alphy · Screen review</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:2rem 5vw;max-width:1480px;background:#faf9f7;color:#1d1b2c;font:16px/1.55 system-ui}
h1,h2{font:normal 2rem Georgia,serif;margin:1.7em 0 .6em}h1{font-size:clamp(2.5rem,6vw,4rem);margin:.4em 0}
nav{position:sticky;top:0;display:flex;overflow:auto;gap:1.4rem;padding:1rem 0;background:#faf9f7;border-bottom:1px solid #dddbd7}
a{color:#4b409d;text-underline-offset:4px}nav a{font-size:.9rem;white-space:nowrap}
section{scroll-margin-top:5rem}div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:1.7rem}
div a{text-decoration:none;color:inherit;font-weight:600;text-transform:capitalize}
img{display:block;object-fit:contain;object-position:center top;width:100%;height:330px;background:#eeedf6;border:1px solid #dddbd7;border-radius:12px;margin-bottom:.5rem}
a:hover img{border-color:#5044c4}small{color:#595770;float:right;font-weight:400}
</style>
<h1>Alphy screen review</h1>
<p>${captures.length} screenshots from local Chromium tests · Run ${status} · <a href="report/index.html">Test report</a></p>
<p>These screens use test data. Select a screen to open the original PNG.</p>
<nav>${Object.entries(sections)
  .map(([id, title]) => `<a href="#${id}">${title}</a>`)
  .join('')}</nav>
${Object.entries(sections)
  .map(
    ([id, title]) =>
      `<section id="${id}"><h2>${title}</h2><div>${captures
        .filter((c) => c.section === id)
        .map(
          (c) =>
            `<a href="${c.href}"><img loading="lazy" src="${c.href}" alt=""><small>${c.device}</small>${c.title}</a>`,
        )
        .join('')}</div></section>`,
  )
  .join('')}
</html>`
writeFileSync(root + '/gallery.html', html)
console.log(captures.length + ' screenshots in ' + root + '/gallery.html')
