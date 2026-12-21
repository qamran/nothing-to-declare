"""Loads the 18 emails. Each one is a JSON file in the folder `bags`."""

from pathlib import Path

from checkpoint.bag import Bag

FOLDER = Path(__file__).parent / "bags"


def load_bags() -> list[Bag]:
    """All bags, always in the same order."""
    return [
        Bag.model_validate_json(file.read_text(encoding="utf-8"))
        for file in sorted(FOLDER.glob("*.json"))
    ]
