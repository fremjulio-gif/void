# VOID

Application web PWA de démonstration de magie et mentalisme (format iPhone 13 mini, style iOS 26 Liquid Glass).

## Les 4 routines disponibles

1. **Code (#9)** — Écran verrouillé avec geste swipe-up vers le pavé numérique (6 ou 4 chiffres), nombre d'essais configurable (1er, 2e ou 3e essai) et ouverture sur l'écran d'accueil (`public/home.jpg` ou image importée) ou sur une carte plein écran.
2. **AirDrop (#8)** — Carte AirDrop en bas de l'écran verrouillé. Mode 2 temps (reconnaissance vocale française des 52 cartes puis détection de pic sonore / claquement) ou claquement seul, miniature carte studio ou document PNG, ouverture instantanée plein écran sur *Accepter*.
3. **Appel (#1)** — Écran d'appel entrant et actif avec minuterie, grille de commandes et haut-parleur. Déclenche l'annonce vocale de la carte armée (avec ambiance téléphonique filtrée), puis l'effet obturateur et l'affichage de la carte.
4. **Notes (#2)** — Liste de notes et éditeur en direct. Remplace automatiquement le nom de carte présent dans la note par la carte armée (mode réécriture caractère par caractère ou mode barré).

## Contrôles et raccourcis

- **Ouvrir les réglages** : appui long (550 ms) ou triple-tap sur l'horloge (écran verrouillé), sur `Urgence` (écran Code), sur `•••` (Notes), en haut au centre (veille OLED) ou appui long dans le coin haut-droit de l'écran d'accueil.
- **Sélection rapide de carte** : sélecteur 2 taps (4 familles × 13 valeurs) dans les réglages.
- **Déclenchement de secours** : appui long (450 ms) sur le bouton torche (AirDrop / Appel) ou tap court sur `•••` dans l'éditeur de note.
- **Reverrouiller depuis l'écran d'accueil** : double-tap dans le coin haut-droit.

## Développement

```bash
npm install
npm run dev
npm run build
```
