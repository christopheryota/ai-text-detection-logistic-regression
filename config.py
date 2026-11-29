"""Application configuration for Verify AI."""

from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "models" / "ai-text-detector-logreg"
MODEL_FILE = MODEL_DIR / "logreg-ai-detector.joblib"

# Label thresholds (0-100 scale) for overall/window labels.
HUMAN_MAX = 30
MIXED_MAX = 70

# Lead statement bands (overall AI score s, 0-100).
# Each entry: (min_score_inclusive, statement).
LEAD_BANDS = [
    (85, "Very likely AI-generated"),
    (70, "Most likely AI-generated"),
    (58, "Leans toward AI"),
    (42, "Mixed signals"),
    (30, "Leans toward human"),
    (15, "Most likely human-written"),
    (0, "Very likely human-written"),
]

# Segmentation
WINDOW_SENTENCES = 3
WINDOW_MIN_WORDS = 25

# Limits
MAX_TEXT_CHARS = 30000
SHORT_TEXT_WORDS = 80

# Evidence strength
STRENGTH_SHORT_WORDS = 80
STRENGTH_STRONG_PUSH = 6.0
STRENGTH_MODERATE_PUSH = 2.5

# Waitress
PORT = 5000
HOST = "127.0.0.1"

SECRET_KEY = "verify-ai-dev-secret-change-me"
