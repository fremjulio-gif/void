# VOID

Application web PWA de démonstration de magie et mentalisme (format iPhone 13 mini, style iOS 26 Liquid Glass). Fonctionne hors ligne et n'utilise jamais le micro.

## La barre du bas

Elle n'apparaît que si on touche ou glisse le bas de l'écran (verrouillé, accueil, carte, notes). Glisser vers le haut depuis la carte ou les notes ramène à l'accueil. Le tout bord du bas reste à iOS.

## Les animations

Ressorts au format d'Apple (`src/core/springs.js`) et mise en scène façon iOS 26 (`src/core/choreography.js`) : touches du pavé qui tombent rangée par rangée, icônes qui arrivent une à une après le code, boutons en verre qui gonflent sous le doigt. Tout est coupé si « Réduire les animations » est activé. Les calques de l'accueil (`home-*.webp`, `home-wall.jpg`, `home-lib-wall.jpg`) sont découpés dans quatre captures de l'iPhone, et le fond dépoli (`wallpaper-glass.jpg`) dans `wallpaper.jpg` : à refaire si ces images changent.

Date et météo de l'accueil sont en direct. `api/alerte.js` (fonction Vercel) lit les vigilances de Météo-France pour la Loire-Atlantique via MeteoAlarm ; sans elle, le widget montre simplement le ciel.

## Les routines

1. **Code (#9)** — Écran verrouillé avec son cadenas (il tremble au balayage, comme quand Face ID ne reconnaît pas), balayage vers le pavé numérique (6 ou 4 chiffres), déverrouillage au 1er, 2e ou 3e essai, puis écran d'accueil (trois pages et la Bibliothèque d'apps, ou image importée) ou carte plein écran (« Photo »).
2. **AirDrop (#8)** — Une tape sur la table fait apparaître la feuille AirDrop sur l'écran verrouillé (accéléromètre). Vignette floue, fichier ou image ; *Accepter* ouvre la carte.
3. **Appel (#1)** — Appel entrant (glisser ou toucher pour répondre). Le bouton *Audio* lance l'annonce vocale de la carte, puis l'obturateur affiche la carte.
4. **Notes (#2)** — Liste de notes et éditeur. Le nom de carte écrit dans la note est réécrit (ou barré) après une tape sur la table.
5. **As** — affiche directement l'As de pique ; une secousse, écran vers le haut, le change en As de trèfle.

## La carte

Une tape la retourne. Elle glisse avec l'inclinaison, peut changer après une secousse (fausse carte puis vraie carte) et se sort de l'écran au doigt. Double tape sur l'écran noir pour reverrouiller.

## Menu

- **Ouvrir** : deux doigts maintenus environ une seconde en haut de l'écran (tous les écrans sauf l'appel).
- **Lancer** : toucher une ligne (As, Code, AirDrop, Appel, Notes) place le téléphone au départ de la routine. Le ⓘ règle cette routine.
- **Image** : la carte utilisée par Code, AirDrop, Appel et Notes.
- **Secours** : appui long sur la torche (AirDrop, Appel) ou tape sur `•••` dans la note.

## Avant une représentation

Installer l'application sur l'écran d'accueil (HTTPS), l'ouvrir une fois avec du réseau, puis activer « Ne pas déranger ».

## Développement

```bash
npm install
npm run dev
npm run build
```

Le service worker met tout en cache à l'installation. Changer `CACHE_NAME` dans `public/sw.js` à chaque déploiement.

## Crédits

Dos de carte dérivés de [USPCC card backs (Bicycle Rider).png](https://commons.wikimedia.org/wiki/File:USPCC_card_backs_%28Bicycle_Rider%29.png) par Mabeenot, Wikimedia Commons, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr) : perspective redressée, version bleue recolorée. Ces deux images (`public/cards/back_*.webp`) sont partagées sous la même licence. « Bicycle » est une marque de The United States Playing Card Company.
