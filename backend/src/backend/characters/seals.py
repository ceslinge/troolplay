"""Le sceau d'un personnage : sa cire et sa forme (#93).

Vides, elles sont tirées du nom : chaque personnage a un sceau à lui sans rien choisir.
Le dessin (la coulée tirée du nom, le relief) est fait par le site, dans frontend/src/lib/seal.ts.

Ajouter une cire ou une forme :
1. l'ajouter ici, et dans frontend/src/lib/seal.ts (tests/test_seal_choices.py vérifie
   que les deux listes disent la même chose) ;
2. écrire une migration qui remplace la contrainte, sur le modèle de « seal choices ».
"""

from enum import StrEnum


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
    ENCRE = "encre"


class SealForm(StrEnum):
    RONDE = "ronde"
    NAVETTE = "navette"
    ECU = "ecu"
