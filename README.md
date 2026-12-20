# VOID

> **Suite de magie & mentalisme minimaliste — 100 % téléphone (PWA iOS 26 Liquid Glass)**  
> Conçue pour du close-up avec cartes face à un public méfiant : zéro matériel externe, téléphone posé en arrière-plan comme un objet ordinaire, sons natifs ultra-crédibles et détournement d'attention.

---

## Vision & Principes

- **Minimalisme absolu** : un seul effet sec et net par routine, aucune fioriture « appli de magie ».
- **Camouflage iOS 26 (Liquid Glass)** : interfaces fidèles à l'iPhone de l'utilisateur *(des captures d'écran de référence seront ajoutées pour un rendu 100 % identique)*.
- **Anti-sceptiques** :
  - Zéro contact (ou contact minimal naturel) avec le téléphone.
  - Délai / décalage temporel (*time misdirection*) entre l'info captée et la révélation.
  - Sons natifs du quotidien (sonnerie, AirDrop, clavier, obturateur) acceptés sans suspicion par le cerveau.
- **Lanceur furtif** : écran de démarrage neutre (noir OLED / faux écran verrouillé). Un geste secret (ex. appui long sur l'heure) ouvre le panneau de réglages caché (sélection du tour, sensibilité micro, nom d'expéditeur, délais, tests audio, backup tactile).

---

## Les 4 tours de la V1

### #1 — Appel iOS 26 + Obturateur *(gros climax audio + photo)*
- **Mise en place** : téléphone posé à plat, écran noir OLED, micro à l'affût.
- **Déroulement** : la carte choisie est nommée naturellement dans le fil du tour. Après un délai configurable (8–25 s), le téléphone sonne pour de vrai avec l'écran d'appel entrant iOS 26 (**« Numéro masqué »**).
- **Double climax** : on décroche et active le **haut-parleur**. Une voix synthétique réaliste (filtrée en bande téléphonique 300–3400 Hz) nomme la carte exacte, suivie d'un **clic sec d'obturateur** et de l'affichage de la photo/carte préchargée (52 cartes).

### #2 — La Note qui se Corrige *(bluff / mensonge en direct)*
- **Mise en place** : fausse app **Notes** iOS 26 ouverte et anodine sur la table.
- **Déroulement** : le spectateur ment ou tente de bluffer sur sa carte à voix haute.
- **Climax** : un vrai son sec de clavier / correcteur automatique retentit. Le mot écrit se **barre tout seul** et se remplace en direct par la vraie carte.

### #8 — AirDrop Fantôme *(déclenchement en 2 temps)*
- **Mise en place** : téléphone posé noir, totalement oublié.
- **Temps 1 — Armement invisible** : le micro capte silencieusement le nom de la carte (dictionnaire phonétique des 52 cartes, zéro son, zéro flash).
- **Temps 2 — Déclenchement chirurgical** : après un court délai de garde, un bruit sec (claquement de doigts ou carte posée/claquée sur la table) déclenche le **vrai son AirDrop** + popup Liquid Glass iOS 26 :
  - Expéditeur mystérieux (ex. **« Inconnu »**, **« Personne »**, configurable).
  - Miniature **studio très propre de la carte seule**.
- **Climax** : quand le spectateur appuie sur **Accepter**, la carte s'ouvre **instantanément en plein écran** (rendu vectoriel/préchargé hors-ligne). Si **Refuser**, la popup se ferme proprement tout en gardant la carte armée en secret.

### #9 — Le Code de Verrouillage *(choc physique manipulé par le spectateur)*
- **Mise en place** : faux écran de verrouillage iOS 26.
- **Déroulement** : le spectateur tape lui-même **4 chiffres totalement libres** (aucun code imposé) pour « deviner » le code du téléphone.
- **Climax** : le cadenas s'ouvre vraiment sous ses propres doigts (option : faux échec crédible au 1er essai, réussite au 2e), révélant la carte pré-armée ou l'écran prévu.

---

## Briques techniques partagées (architecture PWA)

- **UI iOS 26 Liquid Glass** : typographie système (`-apple-system` / SF Pro), flous/transparences fidèles, plein écran standalone sans barre Safari (ajusté via les captures d'écran de référence).
- **Moteur audio (`Web Audio API`)** : latence quasi nulle (haut-parleur interne), sons natifs (AirDrop, appel, obturateur, clavier), filtre téléphonique 300–3400 Hz, synthèse/assemblage vocal réaliste.
- **Moteur micro** :
  - Reconnaissance vocale française + **dictionnaire phonétique des 52 cartes** (*cœur/chœur*, *pique/pic*, etc.).
  - Détection de transitoire / pic sonore (claquement de doigts, carte sur table) avec seuil réglable.
  - Backup tactile invisible en cas d'environnement bruyant.
- **Banque des 52 cartes** : visuels studio propres préchargés (hors-ligne, ouverture instantanée).
- **Réglages persistants** : `localStorage` (tour actif, délais, sensibilité micro, expéditeur AirDrop, modes de déclenchement).

---

## Prochaines étapes

1. Ajouter les **captures d'écran iOS 26** de référence (écran verrouillé, code, appel, Notes, popup AirDrop).
2. Figer les détails fins du **Tour #9** (faux échec au 1er essai ? quoi afficher après déverrouillage ?).
3. Structurer et développer le prototype **PWA** (en commençant par **#8 AirDrop Fantôme** et **#9 Le Code de Verrouillage**).
