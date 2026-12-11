"""Shared text matching helpers backed by the project topic lexicon."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LEXICON = json.loads((ROOT / "data/lexicon.json").read_text(encoding="utf-8"))


def crisis(text: str) -> bool:
    normalized = text.casefold()
    return any(word.casefold() in normalized for word in LEXICON["crisisWords"])


def suggest(text: str) -> list[dict]:
    if crisis(text):
        return []
    suggestions = []
    for topic in LEXICON["topics"]:
        words = [word for word in topic["words"] if word.casefold() in text.casefold()]
        if not words:
            continue
        matching_methods = []
        for method in LEXICON["methods"]:
            if method["topic"] != topic["name"]:
                continue
            cues = [
                cue for cue in method["cues"] if cue.casefold() in text.casefold()
            ]
            if cues:
                matching_methods.append(
                    {"name": method["name"], "plain": method["plain"], "words": cues}
                )
        suggestions.append(
            {"tag": topic["name"], "words": words, "methods": matching_methods}
        )
    return suggestions


def classify_public_text(text: str) -> tuple[list[str], list[str]]:
    normalized = text.casefold()
    matched_methods = [
        method
        for method in LEXICON["methods"]
        if any(alias.casefold() in normalized for alias in method["aliases"])
    ]
    method_topics = {method["topic"] for method in matched_methods}
    matched_topics = [
        topic["name"]
        for topic in LEXICON["topics"]
        if topic["name"] in method_topics
        or any(word.casefold() in normalized for word in topic["words"])
    ]
    return matched_topics, [method["name"] for method in matched_methods]
