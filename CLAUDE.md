# SkynlaDex : décisions du projet

Toujours répondre en français, avec des mots simples. Le fonctionnement et l'organisation du code sont dans
`README.md` ; ce fichier dit ce qui a été décidé et pourquoi. Le tenir à jour à chaque nouvelle décision.

## État (31 décembre 2026)

- En ligne : https://skynladex.vercel.app, dépôt privé GitHub `NicolasDcq/skynladex`, branche `main`.
  Chaque `git push` met le site à jour. Ne pousser qu'avec l'accord de l'utilisateur.
- La collection de référence est désormais **celle du site** (base Upstash Redis, mot de passe). Celle du PC
  (`donnees/`, http://localhost:5173) est séparée : les deux ne se synchronisent pas.
- L'import des 69 cartes du PC vers le site n'a pas été confirmé par l'utilisateur.
- L'accès par Tailscale existe toujours dans le code, mais Tailscale n'est pas installé : Vercel l'a remplacé.

## Décidé par l'utilisateur

**But.** Un vrai gestionnaire de cartes qui reflète ses vrais classeurs : voir les cartes possédées, Pokémon par
Pokémon, de n'importe où, sur téléphone comme sur PC.

**Classeurs**
- 21 classeurs, noirs par défaut et tous de même largeur ; chacun peut changer de couleur.
- Il peut créer d'autres classeurs, avec un nom, une couleur et une catégorie.
- Tous les classeurs se modifient : nom, couleur, catégorie, y compris les 21 classeurs de Pokémon. Accès par le crayon
  à côté de la recherche, puis en touchant un classeur, ou par son titre une fois ouvert.
- **Catégories** : le nom sous les classeurs (Kanto, Johto…). Sur téléphone, 5 classeurs par rangée au plus, centrés,
  sans couper une catégorie entre deux rangées.
- Un Pokémon occupe une ou plusieurs pages, **recto verso** comme dans la vraie vie.
- Un classeur se feuillette comme un vrai, cartes bien visibles. L'ordre des cartes est le sien, déplacées à la main.
- Pastille de prix sur chaque carte et valeur estimée du classeur entier.

**Cartes**
- Ajout par photo (appareil photo du téléphone compris) et scanner qui dit s'il l'a déjà, avec le prix.
- **Rafale** (1er janvier 2027) : au scanner, les cartes passées devant la caméra s'empilent sans rien toucher, puis se
  vérifient et s'ajoutent d'un coup.
- Versions : proposer **seulement les tirages qui existent réellement**, nommés précisément (Holo Cosmos, Reverse
  Copain Ball, tampon GameStop…), jamais un fourre-tout. Tampons et jumbos derrière « Tirages spéciaux ».
- **Vraie rareté** (1er janvier 2027, « pour moi une EX c'est pas une holo ») : la version de base d'une ex, V, GX, illustration
  rare… porte le nom de sa rareté (Double rare, Ultra rare, Promo…), jamais « Holo » (`rarityOf`, `src/lib/versions.js`).
- Le motif d'une reverse se choisit à la main après le scan ; la reverse simple est devinée, à confirmer.
- Chercher une carte par le nom exact d'un Pokémon ne donne que lui (« abo » ne doit pas remonter Badabouin) ; un
  début de nom se cherche au début des mots (`cardMatcher`, `src/lib/cards.js`).
- **Cote selon l'état** (1er janvier 2027) : référence « française, Near Mint », puis réduction selon l'état de chaque carte.
- **Top 5 / 10 / 25** de ses cartes les plus chères (1er janvier 2027), dans « Ma collection » sous la valeur totale. Classement au
  prix d'un exemplaire, dans son état ; chaque version et chaque état compte à part. Le choix 5/10/25 est retenu sur l'appareil.
- Langue de chaque carte montrée par un petit drapeau rond, y compris le français.
- **État** de chaque carte (1er janvier 2027) : petite pastille à côté de la langue, menu dans la fiche, le scanner et l'ajout
  par photo (toute la photo d'un coup ou carte par carte).
- Onglet Séries : cartes possédées et manquantes, extension par extension, en **master set** (1er janvier 2027) : normale,
  reverse et autres versions sont des cartes différentes, comptées, affichées et ajoutées à part, y compris dans la
  recherche et la page d'un Pokémon.

**Apparence**
- Moderne et professionnelle, **pas de skin Pokédex**, agréable sur téléphone et sur PC.
- Détails fins : l'anneau métallique épais sur la tranche a été refusé (« pas du tout esthétique »), il fait 2 px.
- Barre de recherche fine : la grande a été jugée « bien trop grosse » et peu moderne.
- Résultat de recherche sur téléphone : petite image à côté du nom, toute la fiche visible sans défiler.
- Classeur ouvert sur téléphone : le livre rétrécit au besoin pour que le carrousel des Pokémon se voie sans défiler.
  Il remplit l'écran : page ouverte jusqu'au bord, autre côté de la reliure visible à côté, aucun vide au-dessus du menu.
  Son téléphone (Android, application installée) affichait 392 × 698 px sous la barre d'adresse : tester à cette taille.
  Cette barre est retirée par `"display": "standalone"` dans `public/manifest.json`.
- « Masquer les pages vides » est une icône d'œil dans l'en-tête du classeur. Sur téléphone, pas de bouton « Modifier »
  en bas : toucher le titre suffit.
- **Accueil du téléphone** (maquette validée, inspirée d'une application qu'il aime) : recherche de cartes et de Pokémon,
  bloc « Ma collection » en forme de classeur noir avec trois cartes en éventail, classeurs à faire glisser, séries
  commencées. Menu à cinq boutons : Accueil, Classeurs, bouton bleu central, Séries, Pokédex. Le bouton central ouvre
  « Ajouter une carte » (scanner, photo, chercher par nom) ; « Collection » s'ouvre par le bloc noir.
  Les séries y sont en liste, avec leur **logo** (demandé, plutôt qu'une carte), jauge et pourcentage. Styles dans `src/phone.css`. **Le PC garde son menu et ses tuiles.**
- Pas de gros menus : la langue se choisit dans une petite pastille.
- Pas de titre du genre « Dans quel classeur ? » sur l'accueil (« ça fait pas application pro »).
- Téléphone : barre fixe en haut, logo à gauche, interrupteur clair / sombre à droite. Sur PC, il est au bout du menu.
- En-tête d'un classeur : titre, puis cartes / Pokémon / cote en colonnes, même style sur téléphone et PC.
- Nom : SkynlaDex. Logo : classeur noir à anneaux et carte bleue à étoile (`public/icone.svg`).

## Choisi par Claude, jamais confirmé (modifiable sans regret)

- Accueil du téléphone : l'éventail montre les trois cartes les plus chères, la valeur y est sans centimes, et les quatre
  séries affichées sont celles où il a le plus de cartes.
- Master set : versions trouvées dans les boosters (base, holo, reverse, motifs Ball et Énergie). Holo Cosmos, tampons, jumbos
  et 1res éditions n'y comptent que si on les possède. Une carte dans une autre langue compte comme possédée.
- Séries EX : le logo de la série est sur toutes les reverses, elles sont donc de simples « Reverse », pas des tampons.
- État : échelle Cardmarket (MT, NM, EX, GD, LP, PL, PO), **Near Mint par défaut** (demandé), y compris
  pour les cartes déjà rangées ; NM n'est donc jamais noté dans la clé. Deux états = deux pochettes, mais une seule carte dans les séries et les totaux.
- Réductions par rapport à NM : EX 80 %, GD 60 %, LP 45 %, PL 30 %, PO 15 %, MT comme NM (`src/lib/conditions.js`). Ce sont des
  estimations tirées de guides : la cote Cardmarket publique mélange langues et états, aucun prix français NM exact n'est
  gratuit. Pour les vieilles cartes, la cote de départ est donc plutôt basse pour une vraie NM.
- Rafale : la même carte revue après 1,2 s hors du cadre compte pour un exemplaire de plus. Les cartes douteuses ou déjà
  possédées ne sont pas cochées. La liste est gardée sur l'appareil (`scan-rafale`) jusqu'à l'ajout.
- Scanner : reverse reconnue alors qu'on n'a que la normale → « Tu ne l'as pas en reverse ».
- 9 pochettes par page par défaut ; chaque version et chaque langue occupe sa propre pochette.
- Chaque Pokémon commence au recto d'une nouvelle page (déduit de ses photos de classeurs).
- Un classeur créé à la main peut rejoindre une région ou une nouvelle catégorie ; sinon « Mes classeurs », toujours en
  dernier. Sur PC, l'étagère n'est ni centrée ni limitée à 5.
- Les 21 classeurs de Pokémon gardent leur numéro et leurs plages de Pokémon (`src/data/binders.js`), et ne se
  suppriment pas. Un nom donné remplace la plage de numéros sur le dos ; nom vide : retour à « Classeur 3 ».
- Une catégorie de plus de 5 classeurs occupe plusieurs lignes, seule.
- Un exemplaire n'est qu'à un seul endroit : classeur du Pokémon ou classeur personnel.
- Séries, photo et scanner : cartes Pokémon seulement, sans Dresseur ni Énergie. Proposé, il n'a pas donné suite.
- Drapeau britannique pour l'anglais, alors qu'il avait dit « Angleterre ». Annoncé, sans objection.
- Barre du haut absente des pages de détail (classeur, Pokémon, série), qui ont leur propre en-tête.
- Site : mot de passe de 10 caractères au moins, retenu un an par appareil ; changements relus chaque minute.

## Choix techniques

- Cartes, versions et cotes Cardmarket : TCGdex, sans clé. Les reverses que TCGdex oublie sont retrouvées grâce aux
  ventes TCGplayer contenues dans ses fiches (`src/lib/versions.js`).
- **Vrais reflets** (demandés par l'utilisateur, 31 décembre 2026) : malie.io a les calques français depuis **Noir et
  Blanc** (2011) : son index commence à Écarlate et Violet, mais ses fiches brutes donnent les précédents. Copiés et allégés dans `public/reflets/` par `npm run reflets` (à relancer à chaque nouvelle série), car
  malie.io interdit la mise en cache et peut fermer. Source citée en bas de « Ma collection », comme il le demande.
  Ailleurs (cartes plus anciennes, série absente), le reflet reste dessiné par l'application.
- Choix de Claude sur ces reflets : holos très légers, illustrations pleine page laissées intactes (elles étaient
  délavées), motif Poké Ball / Master Ball toujours dessiné mais limité à la vraie zone, Reverse Énergie inchangée.
- Les reflets ne débordent jamais sur le bord argenté ou jaune de la carte, et leurs contours sont adoucis.
- Reverse Énergie : reflet discret, on doit d'abord voir la carte ; seul le bas est teinté, jusqu'au bord argenté, sans cadre visible ; le liseré gauche des cartes récentes est recouvert (`.foil-margin`) (jamais le titre ni l'image, à sa demande), avec un grand disque et le vrai symbole du type, d'après ses trois modèles
  (`src/energies.css`). Le type vient de `src/data/energies.js` (`npm run energies`, à relancer si une nouvelle série a ce motif).
- Pokécardex, sa référence : pas d'API publique trouvée et le site interdit les robots d'IA. **Ne pas l'explorer.**
- Une carte sans image n'est pas reconnue par le scanner (cas signalé : Méga-Kangourex-ex MEP 025). Images de secours :
  malie.io puis pokemontcg.io puis TCGplayer, copiées dans `public/images/` par `npm run index`. À relancer quand
  des promos sortent.
- Reconnaissance des cartes dans le navigateur (OpenCV) : gratuite, et aucune photo n'est envoyée.
- Clé d'une carte : `carte~version@langue#état`. Les parties version et langue manquent si c'est celle de base, l'état si
  c'est Near Mint. Changer un
  identifiant de version existant ferait perdre le lien avec des cartes déjà rangées.
- Drapeaux en SVG : Windows n'affiche pas ceux des émojis.
- Logos des séries : TCGdex, sinon copies dans `public/logos/` (`scripts/extra-logos.mjs`, lancé par `npm run series`). Les promos
  partagent l'étoile « Promo », les McDonald's les arches, les kits du dresseur le logo de leur série.
- `public/images/` et `public/logos/` doivent rester dans Git : ces images manqueraient au site, et leur source ferme le 1er mars 2027.

## Règles de travail

- Ne jamais modifier `donnees/` ni `photos-reverse/` (ses vraies données), ni les envoyer en ligne ou dans Git.
- Ne jamais demander, afficher ni noter son mot de passe ou les clés de la base.
- `dist/` est servi en direct sur le PC : construire et tester dans un autre dossier (`--outDir dist-essai`), avec
  une copie de la collection et une autre adresse, puis seulement `npm run build`. Supprimer ensuite `dist-essai`.
- Toujours vérifier à 375 px et sur PC, en clair et en sombre, avant de dire que c'est fait.
- Redémarrer le serveur du PC seulement si `serveur/serveur.mjs` ou `src/lib/collectionData.js` change.
- `collectionData.js` est partagé par l'application, le serveur du PC et le site : y toucher demande de vérifier
  qu'aucune carte ne se perd (fusion, ancienne page restée ouverte).

## Limites connues

- Changer la langue ou l'état de la même carte différemment sur deux appareils avant leur synchronisation la dédouble.
- Détection des reverses réglée sur deux vraies reverses seulement : à affiner avec d'autres photos.
- Jamais testé par Claude : un vrai téléphone, la caméra en direct, la langue réglée d'un coup sur plusieurs cartes.
- Les copies quotidiennes du site sont dans la même base que la collection : conseiller une sauvegarde par mois.
