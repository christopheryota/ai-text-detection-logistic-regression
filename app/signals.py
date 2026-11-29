"""Hand-written plain-language theme lexicon for grouping model features.

Each theme maps to a list of lowercase terms. A theme is reported only when
features from it are among the strongest contributors for the given text.
"""

THEMES = {
    "formal_connecting": {
        "label": "Formal connecting words",
        "terms": [
            "moreover", "furthermore", "additionally", "overall", "ultimately",
            "therefore", "consequently", "hence", "thus", "nonetheless",
            "nevertheless", "in addition", "accordingly", "subsequently",
            "previously", "meanwhile", "henceforth", "whereby", "wherein",
            "consequently", "notwithstanding", "whereas", "conversely",
        ],
    },
    "both_sides": {
        "label": "Both-sides phrasing",
        "terms": [
            "on one hand", "on the other hand", "in conclusion", "conversely",
            "although", "whereas", "however", "nevertheless", "nonetheless",
            "in contrast", "by comparison", "having said that", "that said",
            "even though", "despite", "notwithstanding",
        ],
    },
    "abstract_buzzwords": {
        "label": "Abstract buzzwords",
        "terms": [
            "landscape", "crucial", "essential", "foster", "navigate", "leverage",
            "paradigm", "ecosystem", "robust", "comprehensive", "seamless",
            "innovative", "transformative", "dynamic", "holistic", "synergistic",
            "cutting edge", "multifaceted", "paramount", "imperative", "pivotal",
            "instrumental", "facilitate", "utilize", "demonstrate", "indicate",
            "suggest", "imply", "signify", "convey", "express", "articulate",
            "elucidate", "illustrate", "exemplify", "underscore", "highlight",
            "emphasize", "accentuate",
        ],
    },
    "personal_voice": {
        "label": "Personal voice",
        "terms": [
            " i ", " my ", " me ", " honestly ", " personally ",
            "in my opinion", "i believe", "i think", "i feel", "i mean",
            "i guess", "i suppose", "we", "our", "us", "myself", "yourself",
        ],
    },
    "casual": {
        "label": "Casual contractions and fillers",
        "terms": [
            "don't", "can't", "won't", "it's", "you're", "they're", "we're",
            "i'm", "i've", "i'd", "like", "um", "uh", "basically", "actually",
            "really", "pretty", "quite", "sort of", "kind of", "gonna", "wanna",
            "kinda", "sorta", "just", "simply", "totally", "absolutely",
            "literally", "obviously", "clearly", "definitely", "probably",
            "maybe", "perhaps", "you know", "well", "so", "anyway", "anyhow",
            "right", "okay", "ok", "yeah", "yes", "no", "nah", "yep", "sure",
            "alright", "fine",
        ],
    },
    "concrete_details": {
        "label": "Concrete details",
        "terms": [],  # detected separately via digits and capitalized words
    },
    "other_patterns": {
        "label": "Other wording patterns",
        "terms": [],  # catch-all for strong unassigned features
    },
}

from config import STRENGTH_MODERATE_PUSH, STRENGTH_SHORT_WORDS, STRENGTH_STRONG_PUSH

STRENGTH_LABELS = {
    "strong": "Strong",
    "moderate": "Moderate",
    "weak": "Weak",
}


def strength_for(abs_contribution: float, word_count: int = 0) -> str:
    if word_count < STRENGTH_SHORT_WORDS:
        return "weak"
    if abs_contribution >= STRENGTH_STRONG_PUSH:
        return "strong"
    if abs_contribution >= STRENGTH_MODERATE_PUSH:
        return "moderate"
    return "weak"
