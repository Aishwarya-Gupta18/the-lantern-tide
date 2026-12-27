# The Lantern Tide

**A small river journey inspired by Thailand's Loy Krathong festival.** Draw a breeze across a moonlit river, guide a candle float through three crossings, and gather drifting blossoms along the way.

> **Play locally:** open `index.html` in a modern browser, or run a tiny local server with the commands below. The game has no build step and no runtime dependencies.

## Project overview

The Lantern Tide is a short, atmospheric 2D browser game about gentle steering and paying attention to a moving current. Its central interaction is a drawn breeze: a mouse or finger stroke leaves a temporary flow on the water, and the float responds to the direction of that stroke. Players guide one little krathong-like float through three increasingly winding passages, collect blossoms, avoid reed beds, and reach each lantern-lit landing.

The game is an original fictional journey inspired by Loy Krathong. It does not recreate a particular community's ceremony. Loy Krathong is observed on the full moon of the twelfth lunar month; customs and meanings vary among regions and communities. A short festival note and reading links are included in the game.

### Objectives

- Finish all three river passages while keeping at least one wick lit.
- Gather as many of the nine blossoms as possible.
- Learn the current's momentum and steer with small, timely strokes.
- Reach the final landing with a calm, readable play experience on desktop or touch screens.

**Play online:** [The Lantern Tide](https://aishwarya-gupta18.github.io/the-lantern-tide/) · **Public repository:** [GitHub](https://github.com/Aishwarya-Gupta18/the-lantern-tide)
## Play

1. Select **Begin the crossing**.
2. Click and drag (or touch and drag) across the water to paint a breeze. The wind travels in the direction of your stroke and fades after a moment.
3. Use the arrows for a quick nudge when you need one. Guide the float around the reed beds, collect the glowing blossoms, and reach the landing at the far bank.
4. A collision costs one of four wicks and restarts that passage. Complete all three passages to finish the journey.

The game has no timer. A run score rewards blossoms and completed crossings; the best score is saved in the browser's local storage.

### Controls

| Input | Action |
| --- | --- |
| Mouse drag / touch drag | Draw a temporary current in the direction of the stroke |
| Arrow keys | Give the float a small directional nudge |
| Pause button / Space | Pause or resume the crossing |

## Visual preview and screenshots

![Illustrated visual preview of The Lantern Tide](screenshots/scene-preview.svg)

The image above is an original scene illustration. Add runtime screenshots of the title screen and a live crossing here before submitting a public release.

## Technology and tools

- HTML5 Canvas for the animated river and game world
- Vanilla JavaScript for input, physics, progression, particles, and saved best score
- CSS for layout, overlays, accessible controls, and responsive presentation
- Google Fonts: Playfair Display, DM Sans, and DM Mono, with system font fallbacks
- No game engine, build tool, external image, or audio asset is required

All game art is drawn in code. The water, temples, float, flowers, reeds, stars, and lights are original procedural illustrations made for this project.

## Architecture

The game is a static site. `index.html` provides the canvas and interface. `src/game.js` owns the game state, updates the float and temporary currents, handles pointer and keyboard input, and draws the scene. `styles.css` contains the page layout and responsive overlays. There is no server-side component or package installation.

```text
.
├── assets/
│   └── favicon.svg
├── screenshots/
│   └── scene-preview.svg
├── src/
│   └── game.js
├── index.html
├── styles.css
├── LICENSE
└── README.md
```

## Run locally

### Open the file

Open `index.html` in a recent desktop or mobile browser. A local server is recommended so browser storage behaves consistently.

### Python local server

From the project directory, run:

```sh
python -m http.server 8000
```

Then visit [http://localhost:8000](http://localhost:8000). Press `Ctrl+C` in the terminal to stop the server.

## Deploy with GitHub Pages

This project needs only static file hosting. Create a public GitHub repository, put the contents of this project at its root, and push the `main` branch. In the repository, open **Settings → Pages**, select **Deploy from a branch**, choose `main` and the `/ (root)` folder, and save. GitHub Pages will show the public game URL after its first deployment finishes.

## Credits and references

- Festival context: [Thailand.go.th — How Loy Krathong Is Celebrated](https://thailand.go.th/public/useful-information-detail/how-loy-krathong-is-celebrated)
- Additional cultural background: [Thailand Foundation — Loy Krathong Festival](https://thailandfoundation.mfa.go.th/en/content/96682-loy-krathing-festival?cate=5d83123615e39c1d34003a35)
- Typefaces: [Playfair Display](https://fonts.google.com/specimen/Playfair+Display), [DM Sans](https://fonts.google.com/specimen/DM+Sans), and [DM Mono](https://fonts.google.com/specimen/DM+Mono), served by Google Fonts under the SIL Open Font License.
- Code, canvas illustrations, interface design, and game concept: original work created for The Lantern Tide.

## License

The project source and original illustrations are available under the [MIT License](LICENSE). The typefaces retain their own SIL Open Font License terms.
