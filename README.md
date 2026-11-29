# Verify AI

An AI-writing detector web app: paste text to get a sentence-by-sentence
report with a plain-language verdict, a Human–Mixed–AI spectrum, passage
highlighting, an evidence-based explanation, and a breakdown of human /
mixed / AI passages.

Plain Flask, HTML, CSS and vanilla JS only — no CDNs, no frameworks — so it
works offline.

## Project layout

```
Verify AI/
├── run.py                 # Waitress entry point (port 5000)
├── config.py              # Configuration (thresholds, lead bands, paths)
├── requirements.txt       # Python dependencies
├── README.md              # This file
├── app/
│   ├── __init__.py        # Flask app factory + routes
│   ├── model.py           # Model loading + scoring + feature contributions
│   ├── signals.py         # Plain-language theme lexicon for evidence
│   ├── templates/
│   │   └── index.html     # Single-page UI
│   └── static/
│       ├── css/style.css  # Design system, light/dark themes, print styles
│       └── js/app.js      # Vanilla JS application logic
└── models/
    └── ai-text-detector-logreg/   # Downloaded model files
```

## Install & run

```sh
# Create and activate a virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Download the model (runs once)
python - <<'PY'
from huggingface_hub import snapshot_download
snapshot_download(
    repo_id="rasbt/ai-text-detector-logreg",
    local_dir="models/ai-text-detector-logreg",
)
PY

# Start the app
python run.py
```

Then open: **http://127.0.0.1:5000/**

## Routes

- `GET /` — main page (single-page app)
- `POST /api/analyze` — JSON in/out: accepts `{"text": "..."}`, returns
  `overall_score`, `overall_label`, `lead_statement`, `confidence_line`,
  `word_count`, `character_count`, `short_text`, `segments` (each with
  `signals` and `summary`), `breakdown`, `evidence`, `observations`,
  `technical`
- `GET /health` — liveness probe (`{"status":"ok","model":true}`)

## Notes

- Scored text is never saved on the server. Recent-scan history (last 5) is
  kept only in your browser's `localStorage`.
- Results are an estimate and can be wrong; short texts (under 80 words) are
  flagged as less reliable.
- Light/dark theme is remembered in `localStorage` and respects
  `prefers-color-scheme`.
- Verify AI is powered by logistic regression and a TF-IDF text-analysis
  pipeline.
