"""Model loading and scoring for Verify AI.

Loads the model once at startup and exposes scoring plus per-feature
contribution extraction (vectorizer values x linear coefficients).
"""

from __future__ import annotations

from pathlib import Path
from typing import Optional, Tuple, List

from joblib import load
import numpy as np

from config import MODEL_FILE

LABEL_HUMAN = 0
LABEL_AI = 1

_model: Optional[object] = None


def _load_model():
    global _model
    if _model is None:
        _model = load(str(MODEL_FILE))
    return _model


def ai_column_index(model) -> int:
    classes = list(model.classes_)
    if 1 in classes:
        return classes.index(1)
    return classes.index(max(classes))


def score(text: str) -> float:
    """Return the AI probability for ``text`` as a number from 0 to 100."""
    model = _load_model()
    column = ai_column_index(model)
    proba = model.predict_proba([text])[0, column]
    return float(round(100 * float(proba), 2))


def score_batch(texts: list[str]) -> list[float]:
    """Return AI probabilities (0-100) for a list of texts."""
    model = _load_model()
    column = ai_column_index(model)
    proba = model.predict_proba(texts)[:, column]
    return [float(round(100 * float(p), 2)) for p in proba]


def load_model():
    """Ensure the model is loaded (idempotent)."""
    return _load_model()


def model_loaded() -> bool:
    return _model is not None


def _pipeline() -> Tuple[object, object]:
    """Return the (tfidf_vectorizer, logistic_regression) from the model.

    The model is a CalibratedClassifierCV whose calibrated_classifiers_[0]
    wraps a FrozenEstimator around a Pipeline with steps ``tfidf`` and
    ``logreg``.
    """
    model = _load_model()
    cc = model.calibrated_classifiers_[0]
    pipe = cc.estimator.estimator
    tfidf = pipe.named_steps["tfidf"]
    logreg = pipe.named_steps["logreg"]
    return tfidf, logreg


def feature_contributions(text: str) -> List[dict]:
    """Return per-feature contributions for ``text``.

    Each item: {"feature": str, "value": float, "weight": float,
    "contribution": float, "direction": "ai" | "human"}.

    Contribution = tfidf_value * coefficient. Positive pushes toward AI,
    negative pushes toward human.
    """
    tfidf, logreg = _pipeline()
    coef = logreg.coef_[0]
    intercept = float(logreg.intercept_[0])
    vec = tfidf.transform([text])
    feature_names = tfidf.get_feature_names_out()

    items: List[dict] = []
    for idx in vec.nonzero()[1]:
        feature = str(feature_names[idx])
        value = float(vec[0, idx])
        weight = float(coef[idx])
        contribution = float(value * weight)
        direction = "ai" if contribution > 0 else "human"
        items.append(
            {
                "feature": feature,
                "value": round(value, 4),
                "weight": round(weight, 4),
                "contribution": round(contribution, 4),
                "direction": direction,
            }
        )
    items.sort(key=lambda x: abs(x["contribution"]), reverse=True)
    return items, intercept


def model_baseline() -> float:
    """Return the logistic regression intercept (baseline log-odds)."""
    _, logreg = _pipeline()
    return float(logreg.intercept_[0])
