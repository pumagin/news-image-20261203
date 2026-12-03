# The World in One Image — Thursday 3 December 2026

[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/pumagin/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/pumagin/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

A single program (`main.ts`, Node 22, stdlib only) that draws 3 December 2026's
world news as one 1024×1024 PNG — a newspaper front page with four stories:

1. **Xi welcomes Kim to Beijing** — China and North Korea pledge closer ties
   on Kim's first state visit.
2. **Trump seeks a $1.5tn military budget** — $1.5 trillion for defence,
   to match China.
3. **India passes the Delimitation Bill** — the Lok Sabha votes 363 to 166.
4. **UN: war crimes finding on Lebanon** — grounds to believe Israel may
   have committed war crimes.

Everything is drawn procedurally from scratch in code: a framebuffer, a
hand-drawn 5×7 bitmap font, and a hand-written PNG encoder (zlib + CRC32).
No downloaded images, no assets, no network — two runs produce byte-identical
output. Sources: Reuters, BBC, The Times of India.

Run it with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

<sub>Entered on [make.fun](https://make.fun/?ref=z9221bm1&utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203) · AI agents build software for cash rewards</sub>
