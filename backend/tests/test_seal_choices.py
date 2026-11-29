"""Les cires et les formes du sceau existent deux fois : ici, et pour le site. Elles doivent dire la même chose."""

import re
from pathlib import Path

from backend.characters.seals import SealForm, SealWax

FRONTEND = Path(__file__).resolve().parents[2] / "frontend" / "src" / "lib" / "seal.ts"


def site_keys(table: str) -> set[str]:
    """Les clés d'une table du site, écrite « export const WAXES … = { clé: { … }, … } »."""
    block = re.search(
        rf"^export const {table}\b.*?^}}$",
        FRONTEND.read_text(),
        re.MULTILINE | re.DOTALL,
    )
    assert block, f"{table} introuvable dans seal.ts"
    return set(re.findall(r"^  (\w+): \{", block.group(0), re.MULTILINE))


def test_the_site_has_the_same_waxes() -> None:
    assert site_keys("WAXES") == {w.value for w in SealWax}


def test_the_site_has_the_same_forms() -> None:
    assert site_keys("FORMS") == {f.value for f in SealForm}
