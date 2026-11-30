"""Le sceau d'un personnage : sa cire, sa forme (#93) et ce qui y est gravé (#169).

Vides, la cire et la forme sont tirées du nom : chaque personnage a un sceau à lui sans
rien choisir. Gravé, un emblème (seal_emblem) : celui d'une classe, ou l'un des autres
ci-dessous ; à défaut, l'initiale. Les images sont dans frontend/public/emblemes/<id>.png.
Le dessin (la coulée tirée du nom, le relief) est fait par le site, dans frontend/src/lib/seal.ts.

Ajouter une cire ou une forme :
Ajouter un emblème : déposer frontend/public/emblemes/<id>.png, puis comme ci-dessous.

1. l'ajouter ici, et dans frontend/src/lib/seal.ts (tests/test_seal_choices.py vérifie
   que les deux listes disent la même chose) ;
2. écrire une migration qui remplace la contrainte, sur le modèle de « seal choices ».
"""

from enum import StrEnum

from backend.characters.classes import CharacterClass


class SealWax(StrEnum):
    SANG = "sang"
    MOUSSE = "mousse"
    NUIT = "nuit"
    PRUNE = "prune"
    MIEL = "miel"
    ARDOISE = "ardoise"
    ROUILLE = "rouille"
    LAGON = "lagon"
    OR = "or"
    GRENAT = "grenat"
    JADE = "jade"
    IVOIRE = "ivoire"


class SealForm(StrEnum):
    RONDE = "ronde"
    LOSANGE = "losange"
    ECU = "ecu"


class OtherEmblem(StrEnum):
    """Les emblèmes qui ne sont pas ceux d'une classe."""

    AMAKNA = "amakna"
    BONTA = "bonta"
    BRAKMAR = "brakmar"
    SUFOKIA = "sufokia"
    KAMA = "kama"
    DOFUS = "dofus"
    EAU = "eau"
    FEU = "feu"
    AIR = "air"
    TERRE = "terre"
    TROOL = "trool"
    TOFU = "tofu"
    ARAKNE = "arakne"
    DRAGOEUF = "dragoeuf"


# Un emblème gravé : celui d'une classe, ou un autre.
SealEmblem = CharacterClass | OtherEmblem
EMBLEMS: tuple[str, ...] = (*CharacterClass, *OtherEmblem)
