# SD-007 — shaurya's site

```
index.html            homepage
gym.html              gym energy module (runs on the visitor)
template.html         starting point for any new page
posts.json            latest Substack posts (written by the GitHub Action, don't edit)

assets/css/sd.css     shared look: colours, fonts, device, switches, keycaps, cursor
assets/css/home.css   homepage only
assets/css/gym.css    gym page only
assets/css/template.css

assets/js/sd.js       shared engine: sounds, dot-matrix display, cursor, theme
assets/js/home.js     homepage only   ← EDIT ME block at the top (NOW countdown)
assets/js/gym.js      gym page only   ← EDIT ME block at the top (demo video)
assets/js/template.js

scripts/fetch_substack.py      reads the Substack feed into posts.json
.github/workflows/substack.yml runs that script every 6 hours
```

## Make a new page
1. Copy `template.html` → `mypage.html`
2. Copy `assets/css/template.css` → `assets/css/mypage.css`
3. Copy `assets/js/template.js` → `assets/js/mypage.js`
4. In `mypage.html`, change the two lines that point at `template.css` and `template.js`.
5. Link to it from `index.html`.

Always load `sd.css` before the page's CSS, and `sd.js` before the page's JS.
Change something in `sd.css` / `sd.js` and every page updates.
