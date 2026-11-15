# Training

## Intent model (`intent/`)

Reads free-form design briefs ("calm cyberpunk, ultra professional") into eleven design axes, vocabulary terms, a typical palette (diagnostic) and font candidates. Output is consumed by the Node runtime (`.agents/skills/unparalleled/engine/intent/`) and the Python runtime (`color_engine/intent.py`, MCP `interpret_brief`).

```bash
uv venv .venv-train --python 3.14
uv pip install --python .venv-train/bin/python "torch==2.15.0+cpu" --index-url https://download.pytorch.org/whl/cpu
uv pip install --python .venv-train/bin/python sentence-transformers model2vec scikit-learn pandas scipy numpy
npm run intent:train          # from the repository root: trains, evaluates, then mirrors the model into the core skill
```

Install torch from the CPU index first. Otherwise PyPI resolves the multi-gigabyte CUDA build.

| Part | What | Provenance |
| --- | --- | --- |
| Student representation | `minishlab/potion-base-8M` static embeddings (model2vec, distilled from `BAAI/bge-base-en-v1.5`), uncentered PCA to 128 dims, int8 per-row quantization | MIT |
| Teacher | `BAAI/bge-base-en-v1.5` sentence transformer, used only at training time | MIT |
| Color axes labels | Measured from PAT palettes (lightness, chroma, warmth, lightness range, hue dispersion) | CyberAgentAILab/text2palette, MIT (`data/pat/`) |
| Non-color axes labels | `intent/lexicon.tsv`: project-authored anchors (energy, formality, density, expressiveness, technicality, era, plus color hypotheses) | Project hypotheses, **not human ratings** |
| Distillation | Teacher heads label a phrase pool (vocabulary, aliases, PAT captions, anchor combinations); student heads learn real plus distilled labels | Derived |
| Palette head | Student embedding → 5 sorted OKLab colors | PAT |
| Fonts | Google Fonts expressive tags (human-rated) and family metadata, fetched at training time | google/fonts `tags/all/families.csv`; fonts.google.com metadata |

Evaluation, written to `training/runs/<run>/report.json` and summarized in the model manifest:
- PAT test Spearman per color axis: teacher, student with and without distillation, and a TF-IDF baseline with the same ridge.
- Held-out lexicon anchors (5-fold grouped CV; the teacher is refit without the held-out anchors before distillation), as MAE against a neutral baseline.
- Held-out directional cases and modifier orderings (`intent/eval_directions.json`), run end to end through the shipped runtime.
- Palette matching distance against the shipped `pat-ridge-1` generator and a mean-palette baseline.
- Tokenizer parity between the pure-Python WordPiece and the reference tokenizer.

## Legacy research (`legacy/`)

The v1/v2 aesthetic-token classifiers from the Color Engine research repository. They need `data/raw/color_pedia.parquet` (about 15 MB, not committed: copy it from the original Color Engine checkout) and the `research` extra. Their reports live in `research/reports/` and `research/model-evaluation/`. The runtime does not use them.
