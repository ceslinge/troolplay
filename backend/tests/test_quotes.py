"""Une valeur entre guillemets français passe par quoted() : espaces insécables, « » jamais seul à la ligne."""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
# « {x} », « ${x} » ou « {x.y} » écrits à la main, dans le code du site ou de l'API.
BY_HAND = re.compile(r"« \$?\{|\} »")


def test_nobody_writes_guillemets_by_hand() -> None:
    sources = [
        *(ROOT / "backend" / "src").rglob("*.py"),
        *(ROOT / "frontend" / "src").rglob("*.ts"),
        *(ROOT / "frontend" / "src").rglob("*.tsx"),
    ]
    found = [
        f"{path.relative_to(ROOT)}:{n}"
        for path in sources
        for n, line in enumerate(path.read_text().splitlines(), 1)
        if BY_HAND.search(line)
    ]

    assert found == [], (
        "Utiliser quoted() (backend/text.py, lib/text.ts) : " + ", ".join(found)
    )
