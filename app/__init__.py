"""Verify AI Flask application factory."""

from __future__ import annotations

import re
from collections import Counter
from datetime import datetime, timezone

from flask import Flask, jsonify, render_template, request

from config import (
    HUMAN_MAX,
    LEAD_BANDS,
    MAX_TEXT_CHARS,
    MIXED_MAX,
    SHORT_TEXT_WORDS,
    STRENGTH_MODERATE_PUSH,
    STRENGTH_SHORT_WORDS,
    STRENGTH_STRONG_PUSH,
    WINDOW_MIN_WORDS,
    WINDOW_SENTENCES,
)
from app.model import feature_contributions, load_model, model_baseline, model_loaded, score, score_batch
from app.signals import THEMES, strength_for

SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")

# Contractions and first-person markers for writing observations.
CONTRACTION_RE = re.compile(r"\b(n't|'re|'ve|'ll|'d|'s|'m)\b", re.IGNORECASE)
FIRST_PERSON_RE = re.compile(r"\b(i|me|my|myself|mine|we|us|our|ours|ourselves)\b", re.IGNORECASE)


def _label(score_value: float) -> str:
    if score_value < HUMAN_MAX:
        return "Human-written"
    if score_value <= MIXED_MAX:
        return "Mixed / unclear"
    return "AI-generated"


def _lead_statement(score_value: float) -> str:
    for min_score, statement in LEAD_BANDS:
        if score_value >= min_score:
            return statement
    return LEAD_BANDS[-1][1]


def _confidence_line(score_value: float) -> str:
    if score_value >= LEAD_BANDS[2][0]:  # >= 58, AI-leaning bands
        return f"The model is {score_value:.0f}% confident this is AI-written."
    if score_value <= LEAD_BANDS[4][0]:  # <= 30, human-leaning bands
        return f"The model is {100 - score_value:.0f}% confident this is human-written."
    return f"The model is torn: {score_value:.0f}% AI, {100 - score_value:.0f}% human."


def _split_sentences(text: str) -> list[str]:
    text = text.strip()
    if not text:
        return []
    parts = SENTENCE_SPLIT_RE.split(text)
    sentences = [p.strip() for p in parts if p.strip()]
    return sentences


def _build_windows(text: str, sentences: list[str]) -> list[dict]:
    """Group sentences into windows of about 3 sentences."""
    if not sentences:
        return []

    offsets: list[int] = []
    cursor = 0
    for sentence in sentences:
        index = text.find(sentence, cursor)
        if index == -1:
            index = cursor
        offsets.append(index)
        cursor = index + len(sentence)

    word_counts = [len(s.split()) for s in sentences]

    merged: list[list[int]] = []
    current: list[int] = []
    current_words = 0

    for i, (sentence, words) in enumerate(zip(sentences, word_counts)):
        if not current:
            current = [i]
            current_words = words
            continue
        if current_words < WINDOW_MIN_WORDS and len(current) < WINDOW_SENTENCES:
            current.append(i)
            current_words += words
        else:
            merged.append(current)
            current = [i]
            current_words = words
    if current:
        merged.append(current)

    windows: list[dict] = []
    for group in merged:
        start = offsets[group[0]]
        end = offsets[group[-1]] + len(sentences[group[-1]])
        window_text = " ".join(sentences[i] for i in group)
        windows.append(
            {
                "text": window_text,
                "start": start,
                "end": end,
                "word_count": sum(word_counts[i] for i in group),
            }
        )
    return windows


def _theme_for_feature(feature: str, active_terms_by_theme: dict) -> str | None:
    """Return the theme name a feature belongs to, or None."""
    feature_lower = feature.lower()
    for theme_name, terms in active_terms_by_theme.items():
        if theme_name in ("concrete_details", "other_patterns"):
            continue
        for term in terms:
            if term in feature_lower:
                return theme_name
    return None


def _find_concrete_details(text: str, contribution_map: dict) -> list[dict]:
    """Detect digits and capitalized words as concrete details."""
    found = []
    # tokens containing digits
    for tok in re.findall(r"\S+", text):
        if re.search(r"\d", tok) and tok in contribution_map:
            found.append((tok, contribution_map[tok]))
    # capitalized words (potential names/places), skip sentence starters
    for tok in re.findall(r"\b[A-Z][a-z]+\b", text):
        if tok in contribution_map:
            found.append((tok, contribution_map[tok]))
    # dedupe
    seen = set()
    uniq = []
    for feature, contrib in found:
        if feature not in seen:
            seen.add(feature)
            uniq.append((feature, contrib))
    return uniq[:8]


def _compute_evidence(text: str, contributions: list[dict]) -> dict:
    """Group feature contributions into plain-language evidence themes."""
    text_lower = text.lower()
    word_count = len(text.split())
    contribution_map = {c["feature"]: c for c in contributions}

    # Determine which lexicon terms appear in the text per theme.
    active_terms_by_theme: dict = {}
    for theme_name, theme in THEMES.items():
        if theme_name in ("concrete_details", "other_patterns"):
            continue
        active = [t for t in theme["terms"] if t in text_lower]
        if active:
            active_terms_by_theme[theme_name] = active

    # Aggregate per theme.
    theme_data: dict = {}
    assigned_features: set = set()

    for theme_name, terms in active_terms_by_theme.items():
        matched = []
        for c in contributions:
            if _theme_for_feature(c["feature"], {theme_name: terms}) == theme_name:
                matched.append(c)
                assigned_features.add(c["feature"])
        if not matched:
            continue
        ai_push = sum(c["contribution"] for c in matched if c["direction"] == "ai")
        human_push = sum(-c["contribution"] for c in matched if c["direction"] == "human")
        total_push = ai_push + human_push
        theme_data[theme_name] = {
            "label": THEMES[theme_name]["label"],
            "ai_push": round(ai_push, 2),
            "human_push": round(human_push, 2),
            "total_push": round(total_push, 2),
            "direction": "ai" if ai_push > human_push else "human",
            "strength": strength_for(abs(total_push), word_count),
            "features": matched[:6],
        }

    # Concrete details.
    concrete = _find_concrete_details(text, contribution_map)
    if concrete:
        ai_push = sum(c["contribution"] for _, c in concrete if c["direction"] == "ai")
        human_push = sum(-c["contribution"] for _, c in concrete if c["direction"] == "human")
        total_push = ai_push + human_push
        theme_data["concrete_details"] = {
            "label": THEMES["concrete_details"]["label"],
            "ai_push": round(ai_push, 2),
            "human_push": round(human_push, 2),
            "total_push": round(total_push, 2),
            "direction": "ai" if ai_push > human_push else "human",
            "strength": strength_for(abs(total_push), word_count),
            "features": [{"feature": f, "contribution": c} for f, c in concrete],
        }
        for f, _ in concrete:
            assigned_features.add(f)

    # Other patterns: top unassigned features.
    other = [c for c in contributions if c["feature"] not in assigned_features][:6]
    if other:
        ai_push = sum(c["contribution"] for c in other if c["direction"] == "ai")
        human_push = sum(-c["contribution"] for c in other if c["direction"] == "human")
        total_push = ai_push + human_push
        theme_data["other_patterns"] = {
            "label": THEMES["other_patterns"]["label"],
            "ai_push": round(ai_push, 2),
            "human_push": round(human_push, 2),
            "total_push": round(total_push, 2),
            "direction": "ai" if ai_push > human_push else "human",
            "strength": strength_for(abs(total_push), word_count),
            "features": other,
        }

    # Rank themes by total push magnitude, take top 5.
    ranked = sorted(theme_data.values(), key=lambda t: -abs(t["total_push"]))[:5]

    # Balance line.
    total_ai = sum(t["ai_push"] for t in theme_data.values())
    total_human = sum(t["human_push"] for t in theme_data.values())
    total_all = total_ai + total_human
    balance_pct = round(total_ai / total_all * 100) if total_all else 50

    # Summary sentence.
    if total_ai > total_human * 1.1:
        summary = f"AI-leaning signals account for about {balance_pct}% of the total push."
    elif total_human > total_ai * 1.1:
        summary = f"Human-leaning signals account for about {100 - balance_pct}% of the total push."
    else:
        summary = "The signals offset each other, leaving the result mixed."

    return {
        "themes": ranked,
        "balance_pct": balance_pct,
        "summary": summary,
    }


def _segment_signals(segment_text: str) -> dict:
    """Compute signals and a plain summary for a single passage."""
    contribs, _ = feature_contributions(segment_text)
    if not contribs:
        return {"signals": [], "summary": "No strong wording signals detected in this passage."}

    top = contribs[:3]
    signals = [
        {
            "word": c["feature"],
            "direction": c["direction"],
            "contribution": round(abs(c["contribution"]), 2),
        }
        for c in top
    ]

    ai_push = sum(c["contribution"] for c in top if c["direction"] == "ai")
    human_push = sum(-c["contribution"] for c in top if c["direction"] == "human")
    if ai_push > human_push:
        direction = "AI"
        words = ", ".join(f"'{c['feature']}'" for c in top if c["direction"] == "ai") or "wording"
        summary = f"This passage leans AI: {words} push toward AI-generated writing."
    elif human_push > ai_push:
        direction = "human"
        words = ", ".join(f"'{c['feature']}'" for c in top if c["direction"] == "human") or "wording"
        summary = f"This passage leans human: {words} push toward human-written writing."
    else:
        direction = "mixed"
        summary = "The wording in this passage sends mixed signals."

    return {"signals": signals, "summary": summary, "direction": direction}


def _writing_observations(text: str, sentences: list[str]) -> list[dict]:
    """Compute plain writing facts from the text (context, not model input)."""
    observations = []

    if sentences:
        lengths = [len(s.split()) for s in sentences]
        observations.append(
            {
                "label": "Sentence length range",
                "value": f"{min(lengths)} to {max(lengths)} words (average {sum(lengths) // len(lengths)})",
            }
        )

    contraction_matches = CONTRACTION_RE.findall(text)
    if contraction_matches:
        observations.append(
            {
                "label": "Contractions",
                "value": f"{len(contraction_matches)} contraction(s) found (e.g., '{contraction_matches[0]}')",
            }
        )

    fp_matches = FIRST_PERSON_RE.findall(text)
    if fp_matches:
        observations.append(
            {
                "label": "First-person voice",
                "value": f"{len(fp_matches)} first-person word(s) (e.g., '{fp_matches[0]}')",
            }
        )

    # Repeated sentence openers (first 3 words of each sentence).
    openers = []
    for s in sentences:
        words = s.split()
        if len(words) >= 3:
            openers.append(" ".join(words[:3]).lower())
    if openers:
        counts = Counter(openers)
        repeated = [(op, c) for op, c in counts.items() if c > 1]
        if repeated:
            repeated.sort(key=lambda x: -x[1])
            top_op, top_c = repeated[0]
            observations.append(
                {
                    "label": "Repeated sentence openers",
                    "value": f"'{top_op}' opens {top_c} sentence(s)",
                }
            )

    return observations[:3]


def _technical_details(text: str, segments: list[dict], overall_score: float) -> dict:
    """Gather technical details for the collapsed section."""
    contribs, baseline = feature_contributions(text)
    top_features = contribs[:10]

    return {
        "raw_score": round(overall_score, 2),
        "thresholds": {
            "human_below": HUMAN_MAX,
            "mixed_up_to": MIXED_MAX,
            "ai_above": MIXED_MAX,
        },
        "baseline_contribution": round(baseline, 4),
        "top_features": [
            {
                "feature": c["feature"],
                "weight": c["weight"],
                "value": c["value"],
                "contribution": round(c["contribution"], 4),
                "direction": c["direction"],
            }
            for c in top_features
        ],
        "window_sizes": [s["word_count"] for s in segments],
        "per_passage_scores": [
            {"start": s["start"], "end": s["end"], "score": s["score"], "label": s["label"]}
            for s in segments
        ],
    }


def create_app() -> Flask:
    app = Flask(__name__, template_folder="templates", static_folder="static")
    app.config.from_mapping(SECRET_KEY="verify-ai-dev-secret-change-me")

    # No-cache headers for static assets during development so browsers
    # never pair an old cached JS/CSS file with new markup.
    @app.after_request
    def _no_cache_static(response):
        if request.path.startswith("/static/"):
            response.cache_control.no_cache = True
            response.cache_control.no_store = True
            response.cache_control.must_revalidate = True
            response.headers["Pragma"] = "no-cache"
            response.headers["Expires"] = "0"
        return response

    with app.app_context():
        load_model()

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.get("/health")
    def health():
        return jsonify({"status": "ok", "model": model_loaded()})

    @app.post("/api/analyze")
    def analyze():
        payload = request.get_json(silent=True) or {}
        text = payload.get("text", "")

        if not isinstance(text, str):
            return jsonify({"error": "text must be a string"}), 400

        text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", text)

        if not text.strip():
            return jsonify({"error": "text is empty"}), 400

        if len(text) > MAX_TEXT_CHARS:
            return (
                jsonify(
                    {
                        "error": f"text is too long (max {MAX_TEXT_CHARS} characters)"
                    }
                ),
                400,
            )

        words = text.split()
        word_count = len(words)
        character_count = len(text)
        short_text = word_count < SHORT_TEXT_WORDS
        reading_time = max(1, round(word_count / 200))

        now = datetime.now(timezone.utc).isoformat()

        sentences = _split_sentences(text)
        windows = _build_windows(text, sentences)
        window_texts = [w["text"] for w in windows]
        scores = score_batch(window_texts) if window_texts else []

        segments = []
        breakdown_words = {"Human-written": 0, "Mixed / unclear": 0, "AI-generated": 0}
        total_window_words = 0

        for window, score_value in zip(windows, scores):
            label = _label(score_value)
            seg_info = _segment_signals(window["text"])
            segments.append(
                {
                    "text": window["text"],
                    "start": window["start"],
                    "end": window["end"],
                    "score": score_value,
                    "label": label,
                    "word_count": window["word_count"],
                    "signals": seg_info["signals"],
                    "summary": seg_info["summary"],
                }
            )
            breakdown_words[label] += window["word_count"]
            total_window_words += window["word_count"]

        if total_window_words:
            breakdown = {
                label: round(count / total_window_words * 100)
                for label, count in breakdown_words.items()
            }
        else:
            breakdown = {"Human-written": 0, "Mixed / unclear": 0, "AI-generated": 0}

        overall_score = score(text)
        overall_label = _label(overall_score)

        # Evidence from whole text.
        contribs, _ = feature_contributions(text)
        evidence = _compute_evidence(text, contribs)

        # Writing observations.
        observations = _writing_observations(text, sentences)

        # Technical details.
        technical = _technical_details(text, segments, overall_score)

        return jsonify(
            {
                "timestamp": now,
                "reading_time": reading_time,
                "overall_score": overall_score,
                "overall_label": overall_label,
                "lead_statement": _lead_statement(overall_score),
                "confidence_line": _confidence_line(overall_score),
                "word_count": word_count,
                "character_count": character_count,
                "short_text": short_text,
                "segments": segments,
                "breakdown": breakdown,
                "evidence": evidence,
                "observations": observations,
                "technical": technical,
            }
        )

    return app
