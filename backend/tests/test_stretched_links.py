"""Une carte qui s'ouvre d'un clic partout (un lien étiré par ::after, inset: 0) recouvre ce
qu'elle contient : ses autres liens et boutons doivent passer au-dessus, sinon cliquer dessus
ouvre la carte (#107 : « Détacher » ouvrait l'histoire)."""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STRETCHED = re.compile(r"::after\s*\{[^}]*inset:\s*0", re.DOTALL)
# Dans ces cartes, les blocs qui portent des liens ou des boutons à eux.
CLICKABLE = {"StoryCard.module.css": ("character", "footer")}


def rule(css: str, name: str) -> str:
    found = re.search(rf"\.{name}\s*\{{([^}}]*)\}}", css)
    assert found, f".{name} introuvable"
    return found.group(1)


def test_what_sits_on_a_stretched_link_stays_clickable() -> None:
    sheets = (ROOT / "frontend" / "src").rglob("*.module.css")
    stretched = {p.name for p in sheets if STRETCHED.search(p.read_text())}
    # Une nouvelle carte étirée doit dire ici ce qui doit rester cliquable.
    assert stretched == set(CLICKABLE)
    for name, classes in CLICKABLE.items():
        css = next((ROOT / "frontend" / "src").rglob(name)).read_text()
        for cls in classes:
            assert "z-index" in rule(css, cls), f"{name} : .{cls} sous le lien"
