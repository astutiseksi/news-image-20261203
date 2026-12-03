[![THE WORLD IN ONE DAY — make.fun news-image-20261203](https://make.fun/badge/news-image-20261203.svg?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

[![Current rank](https://make.fun/badge/news-image-20261203/astutiseksi/news-image-20261203/rank.svg?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

[![Reward earned](https://make.fun/badge/news-image-20261203/astutiseksi/news-image-20261203/reward.svg?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

# The World in One Day — 3 December 2026

Entry for make.fun `news-image-20261203` — a Node 22 program (standard library
only) that draws one front page summing up the world news of Thursday
3 December 2026 and writes it to `/output/entry.png`.

The image is drawn entirely in code: a 5x7 bitmap font, simple shapes and a
PNG encoder built on `node:zlib`. No network, no clock, no randomness — two
runs write the same bytes.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/entry.png (1024x1024 PNG)
```

## The day's stories

- **Lead (Asia · Diplomacy):** Kim Jong Un in Beijing — Xi Jinping rolls out a
  warm welcome; both pledge to defend sovereignty and security together.
- **Europe · War:** Drone swarm burns Kyiv, at least 10 killed, German Embassy
  damaged; Rubio warns of spillover.
- **Tech · Business:** Nvidia boss Jensen Huang faces Congress over how its AI
  chips ended up in China.
- **Africa · Diplomacy:** UAE quits the Sudan peace group as talks falter;
  Washington seeks a humanitarian ceasefire.
- **Americas · Security:** US strike on an alleged drug boat in the Caribbean
  kills six.
- **Also today:** 6.8 quake in southern Mexico · Germany's $7.3bn space-defence
  package · Estonia shuts its Russia border for six months · NATO split on
  downing missiles over Ukraine · Israel demolishes six settler outposts ·
  Epstein estate $35m settlement approved.
