# Ali and Jasmine's Wicked Adventure

A top-down action RPG for the browser, built with Three.js (WebGPU, with WebGL2 as fallback).

![The castle gate](bilder/slottsport.jpg)

## Play

**[Play in the browser](https://mamni142.github.io/ali-and-jasmines-wicked-adventure/)**

Four heroes: Ali and Jasmine (each picks one element: fire, lightning, frost or arcane), the Warrior and the Paladin. A campaign in five acts, dungeons with three to five bosses, places up in the heights, a bank, and co-op for two.

| Key | Does |
| --- | --- |
| W A S D | Walk |
| Left / right mouse button | Attack / signature spell |
| Q, E, R | Spells (E also talks, opens and enters) |
| F | Ultimate |
| Space or Shift | Dash |
| M / Tab | Map / route |
| I / K / J / O | Bag / talents / dungeon journal / friends |
| Enter | Chat |
| 1, 2, 3 | Need, Greed, Pass when loot is shared |
| N / Esc | Sound off / pause |

**Co-op:** choose Friends on the title screen, or host from the co-op panel and give the code to your friend. The computers talk straight to each other, so each can see the other's network address.

**Saving:** the game saves in the browser. A save can be carried to another computer with a Soul Key. Saving online needs a Supabase project of your own: run `cloud/supabase.sql` in it and fill in `cloud/config.js`.

## Run it yourself

Needs [Node.js](https://nodejs.org). In this folder:

```
node serve.mjs
```

Then open http://localhost:5180. Nothing to install: Three.js is included in `vendor/`.

The page runs the packed game in `dist/`. After changing the source, pack it again with `npm install` (once) and `node build.mjs`.
