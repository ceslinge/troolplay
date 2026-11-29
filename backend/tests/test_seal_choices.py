"""Les cires et les formes du sceau existent deux fois : ici, et pour le site. Elles doivent dire la même chose."""

import re
from pathlib import Path

from backend.characters.seals import EMBLEMS, OtherEmblem, SealForm, SealWax

SITE = Path(__file__).resolve().parents[2] / "frontend"
FRONTEND = SITE / "src" / "lib" / "seal.ts"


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


def test_the_site_has_the_same_other_emblems() -> None:
    assert site_keys("OTHER_EMBLEMS") == {e.value for e in OtherEmblem}


def test_every_emblem_has_its_image_and_every_image_its_emblem() -> None:
    images = {p.stem for p in (SITE / "public" / "emblemes").glob("*.png")}

    assert images == set(EMBLEMS)


def test_the_team_seal_wears_the_logo_t() -> None:
    """Le « t » du sceau de l'équipe est celui du favicon : un même tracé, en deux endroits."""
    favicon = re.search(
        r'<path fill="[^"]+" d="([^"]+)"', (SITE / "public" / "favicon.svg").read_text()
    )
    seal = re.search(r"TEAM_LETTER =\s+'([^']+)'", FRONTEND.read_text())
    assert favicon and seal

    assert seal.group(1) == favicon.group(1)
