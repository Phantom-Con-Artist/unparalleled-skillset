# Palette library sources

The files in this folder are data, not design advice. How to use them is in [references/palette-library.md](../../references/palette-library.md).

## wada.json: combinations from Sanzo Wada

- **Work:** *A Dictionary of Color Combinations*, compiled by Sanzo Wada (1883–1967) from his six-volume *Haishoku Soukan* (1933–34). A modern edition is published by Seigensha Art. The 348 combinations and the colour names are Wada's.
- **Dataset:** [dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations) by Matt DesLauriers, built on data first compiled by Dain M. Blodorn Kim for [sanzo-wada](https://github.com/dblodorn/sanzo-wada), also MIT-licensed. The values are the CMYK percentages printed in the book, converted to sRGB. They describe printed swatches, so expect them to look different on a screen.
- **Changes here:** fields reduced to name, hex, CMYK and chapter. Combinations are listed by number (1–348) as indexes into `colors`.
- **Licence of the dataset (MIT):**

```text
The MIT License (MIT)
Copyright (c) 2020 Matt DesLauriers

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE
OR OTHER DEALINGS IN THE SOFTWARE.
```

Credit Wada and the dictionary when a design uses one of these combinations, for example "Wada combination 214, adapted".

## xkcd.json: common colour names

- **Source:** the [xkcd colour survey](https://xkcd.com/color/rgb.txt) by Randall Munroe (2010): 949 names that people most often gave to sRGB colours.
- **Licence:** [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), as stated in the file's first line.
- **Changes here:** converted to `[name, hex]` pairs.

## Plain-language descriptions

`describe()` in `index.mjs` builds names such as "deep reddish orange" from measured OKLCH lightness, chroma and hue. It borrows the idea of the ISCC–NBS modifiers (pale, light, deep, grayish, vivid) but is this project's own approximate scheme, not the ISCC–NBS standard.
