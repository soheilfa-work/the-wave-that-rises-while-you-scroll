# The Wave That Rises While You Scroll

A full-screen cinema strip of twenty 2026 film posters. Scroll and the reel moves through a fixed focus band: the poster in that band widens and returns to color, while the rest stay narrow and grayscale. Scroll faster and the strip bows toward the camera along that band. The bow tracks scroll speed, then settles flat when you stop.

Click a poster to open it. The frame grows from the card on the strip to fill the screen, and closes back onto the same card.

Live demo: [the-wave-that-rises-while-you-scrol.vercel.app](https://the-wave-that-rises-while-you-scrol.vercel.app/)

## Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
npm run build
npm start
npm run lint
```

Scroll with the wheel, a touch drag, or the page scrollbar. Press Escape or the close control to leave the open poster. `prefers-reduced-motion` skips the modal animation and keeps the strip usable.

## How the effect works

The page is a fixed WebGL canvas. A spacer taller than the viewport gives the page a real scroll range, and a smoothed scroll value drives a vertical stack of planes.

| Piece | Role |
| --- | --- |
| `components/hero.tsx` | Mounts the canvas, the side copy, and the poster dialog. |
| `lib/create-intro.ts` | Builds the Three.js strip, follows scroll, scales the focus poster, and opens the dialog from the card’s screen rect. |
| `lib/shaders.ts` | Bends the strip and colors the focus poster. |

The vertex shader measures each vertex’s world Y against a horizontal line just below center. A smooth falloff pushes that band forward in Z. `uBumpHeight` comes from scroll speed, smoothed so the ridge rises and falls instead of snapping.

The fragment shader keeps the print honest while the card changes width. A horizontal UV window crops tighter on narrow cards, so widening reveals the sides instead of stretching the image. A cover scale fills the plane. Saturation mixes each pixel toward its luma, so posters outside the band read as grayscale and the one in the band comes back to full color.

Posters live in the `FILMS` list in `lib/films.ts`. The page loads the WebP files in `public/images` and `public/modal`, already sized for the strip and the dialog. The JPEGs beside them are the full-size sources.

## Stack

[Next.js](https://nextjs.org) 16, React 19, [Three.js](https://threejs.org), [GSAP](https://gsap.com), and Tailwind CSS 4. Type is Oswald, loaded with `next/font`.
