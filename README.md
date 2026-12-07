# intreccio

A generative piece built from hand-drawn SVG units. The units drift through a slowly changing field. Each is drawn twice, mirrored across the vertical center. The rules are simple and repeated; complexity emerges instead of being planned.

> You don't need something more to get something more.
> – Murray Gell-Mann

## Files

- `index.html` + `v4.js`: the front page, version 4 (the current standard).
- `v1.html`–`v3.html` + `v1.js`–`v3.js`: the earlier versions.
- In each script, the `CONFIG` block at the top holds the palette, the list of units and all the tuning knobs.
- `units/`: one SVG per shape.

## Versions

- **1** (`v1.html`, `v1.js`): mirrored units drifting through a current, flat and without layers.
- **2** (`v2.html`, `v2.js`): adds a color triad, visual depth and narrative ideas to the mirroring:
	- IKB, rose, gold. The ground is the blue pushed toward black. 
	- Units moving toward you are blue, those moving away turn rose. 
	- Units come in pairs which spin in opposite directions: when one moves toward you, the other moves away. Gold threads join the pairs.
	- As a unit drifts toward the center line, its thread brightens. When the unit crosses, a gold point runs along the thread towards its paired unit. On arrival both units flip their spin and their color, both flash gold, and the unit that received the point changes direction.
	- A unit that passes the nearest plane comes back at the farthest one. The image  feeds back into itself, shrinking toward the centre and reddening with each generation. (Press **e** to switch the echoes off)
	- Each unit carries a partner inside it, smaller and turned the other way.
- **3** (`v3.html`, `v3.js`): a copy of 2 with two changes:
	- The ground is a shade lighter: `#000f3a` instead of `#000c2e`, the same hue.
	- ~20% of the pairs are drawn as outlines. When a pair flips, an outlined pair fills in, and another pair elsewhere becomes an outline.
	- The number of outlines stays constant, but they keep moving around. Outlines run all the way down to nested units, and their echoes leave contour lines.
- **4** (`index.html`, `v4.js`): a copy of 3 with two changes:
	- The ground is a deep, cool violet, `#190636`, at the same perceived lightness (OKLab L 0.19) as III's `#000f3a`. Nested cut-outs take the violet too.
	- About 30% of pairs are outlined instead of 20%.
