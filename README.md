# SkynlaDex

Gestionnaire de collection de cartes Pokémon (React + Vite) : quelles cartes je possède,
Pokémon par Pokémon, et à quelle page de quel classeur elles se trouvent.

## Lancer le projet

Il faut [Node.js](https://nodejs.org) 22.12 ou plus récent.

```
npm install
npm run build
```

Ensuite, double-clique sur `SkynlaDex.cmd` (ou `npm start`). L'application est sur
http://localhost:5173, tant que la fenêtre reste ouverte.

Pour modifier le code : `npm run dev` (port 5174), puis `npm run build` pour mettre à jour la
version servie. Avec le serveur lancé, le mode dev utilise la vraie collection.

## Sur le téléphone

1. Le PC est allumé, l'application lancée, le téléphone sur le même Wi-Fi.
2. La première fois, Windows demande si Node.js peut communiquer sur le réseau : autoriser.
3. Sur le PC : Collection, « Connecter un téléphone », puis scanner le QR code.
4. Le téléphone signale une connexion non privée, car le certificat vient du PC et non d'un
   organisme reconnu. Options avancées, puis continuer. Ensuite, autoriser la caméra.

Si la page ne s'ouvre pas, le pare-feu la bloque sans doute. Dans PowerShell en administrateur :

```
New-NetFirewallRule -DisplayName "Mes classeurs" -Direction Inbound -Protocol TCP -LocalPort 8443 -RemoteAddress LocalSubnet -Action Allow
```

Si le PC change d'adresse sur le réseau, refaire l'étape 3. Une adresse fixe se règle dans la box.
Pour déconnecter tous les téléphones : fermer l'application et supprimer `donnees/appareils.json`.

## En ligne, avec Vercel (PC éteint compris)

La collection est alors dans une base Redis en ligne, derrière un mot de passe. L'application est visible par
qui connaît l'adresse, pas la collection. `donnees/` et `photos-reverse/` ne sont jamais envoyés (`.vercelignore`).

1. Créer un compte gratuit sur https://vercel.com.
2. Dans PowerShell, depuis ce dossier : `npx.cmd vercel login`, puis `npx.cmd vercel link` (créer un nouveau
   projet, garder les réglages proposés).
3. Sur vercel.com, dans le projet : Storage, créer une base Upstash Redis (offre gratuite, région en Europe) et
   la relier au projet. Elle ajoute `KV_REST_API_URL` et `KV_REST_API_TOKEN`.
4. Settings, Environment Variables : ajouter `MOT_DE_PASSE`, 10 caractères au moins, qui ne sert nulle part ailleurs.
5. `npx.cmd vercel --prod` : l'adresse s'affiche à la fin. La même commande sert à chaque mise à jour.
6. Sur le PC : Collection, « Télécharger une sauvegarde ». Sur le site : Collection, « Restaurer un fichier ».

Avec GitHub : pousser ce dossier dans un dépôt privé, l'importer sur https://vercel.com/new à la place des
étapes 2 et 5, puis « Redeploy » après les étapes 3 et 4. Chaque `git push` met ensuite le site à jour.

Ensuite, n'utiliser que l'adresse en ligne : l'application du PC garde sa propre collection, les deux ne se
parlent pas. Changer `MOT_DE_PASSE` puis relancer l'étape 5 déconnecte tous les appareils. Une copie par jour de
modification est gardée dans la base (60 au plus, clé `skynladex:copies`).

## Hors de la maison, avec Tailscale

Tailscale relie le PC et le téléphone par un réseau privé, avec une vraie adresse https : pas
d'avertissement, et la caméra marche partout. Le PC doit rester allumé, connecté, application lancée.

1. Installer Tailscale (https://tailscale.com/download) sur le PC et le téléphone, avec le même compte.
2. Sur le PC, une seule fois, dans PowerShell :

   ```
   & "C:\Program Files\Tailscale\tailscale.exe" serve --bg 5173
   ```

   La première fois, un lien s'affiche pour activer le https. Le nom du PC sera alors inscrit dans un
   registre public de certificats : pour le changer, le renommer avant dans la console Tailscale.
   Le PC reste joignable par tes seuls appareils.
3. Dans Collection, « Connecter un téléphone », puis scanner le nouveau QR code.

Utiliser `serve`, jamais `funnel`, qui ouvre au public (l'application refuse alors de répondre).
Pour arrêter : la même commande, suivie de `off`.

## Où est enregistrée la collection ?

Dans `donnees/collection.json` sur le PC, avec une copie par jour de modification dans
`donnees/copies/` (60 au plus). Chaque appareil en garde aussi une copie : une page déjà ouverte
continue sans réseau, et ses changements sont ajoutés à ceux des autres au retour. L'onglet
Collection permet aussi de télécharger une sauvegarde.

Ne partage pas le dossier `donnees/` : il contient la clé du certificat.

## Rangement

- Les pages sont recto verso, comme les vraies. Chaque Pokémon commence au recto d'une nouvelle page,
  continue au verso, puis sur autant de pages qu'il faut.
- Un classeur s'ouvre pour être feuilleté : en double page sur grand écran, un côté à la fois sur
  téléphone (un verso vide est alors sauté). « Vue d'ensemble » montre toutes les pages.
- Une carte ajoutée va après la dernière. « Ranger mes cartes » (ou la souris) la déplace où l'on veut,
  et on peut laisser des pochettes vides. Les doubles partagent une pochette.
- Chaque version d'une carte (reverse, holo, 1re édition, Poké Ball, Master Ball, Copain Ball,
  Love Ball, Rapide Ball, Sombre Ball, Énergie, Team Rocket, Cosmos, tampon, jumbo) a son compteur
  et sa pochette. La photo et le scanner ne devinent que les reverses, à confirmer ;
  le motif se choisit à la main. Seules les versions existantes sont proposées, d'après la fiche
  TCGdex complétée par ce que vend TCGplayer (`src/lib/versions.js`).
- Les numéros de page des Pokémon suivants se décalent automatiquement.

## Langue des cartes

- Chaque carte a une langue, français par défaut, choisie à l'ajout et modifiable dans sa fiche. Deux langues
  d'une même carte occupent deux pochettes. Un petit drapeau montre la langue sur chaque pochette.
- La photo et le scanner ne reconnaissent pas la langue. L'image s'affiche dans la langue de la carte quand
  TCGdex l'a (anglais, allemand, espagnol, italien, portugais).
- La cote Cardmarket ne distingue pas les langues ; les cartes japonaises, coréennes et chinoises n'en ont pas.

## Classeurs personnels et couleurs

- « Nouveau », au bout de l'étagère, crée un classeur avec un nom, une couleur et une catégorie (`src/lib/categories.js`). Ses cartes se suivent
  de pochette en pochette ; on les ajoute depuis sa page, par photo ou au scanner (« Ranger dans »).
- Un exemplaire n'est qu'à un seul endroit : le ranger dans un classeur personnel l'enlève de la page
  de son Pokémon. Supprimer un classeur personnel y remet ses cartes.
- Le crayon de l'accueil, ou le titre d'un classeur ouvert, modifie son nom, sa couleur et sa catégorie. Les 21
  classeurs de Pokémon, noirs au départ, gardent leur numéro et leurs Pokémon.

## Séries

L'onglet Séries montre les cartes Pokémon de chaque extension, possédées ou manquantes (sans les cartes
Dresseur et Énergie). La liste est préparée d'avance. Après la sortie d'une extension :

```
npm run index
npm run series
npm run energies
npm run build
```

## Cotes

- Tendance Cardmarket, lue chez TCGdex (`src/lib/prices.js`), par version. Gardée un jour sur l'appareil.
- Chaque carte porte sa cote dans le classeur, dont la valeur estimée est en tête. La valeur totale est
  dans l'onglet Collection. Les cartes sans cote connue n'y sont pas comptées.
- L'état et la langue des cartes ne sont pas pris en compte.

## Ajouter par photo et scanner

La reconnaissance se fait entièrement dans le navigateur : la photo n'est envoyée nulle part.
Chaque carte Pokémon française a une empreinte visuelle dans `public/reconnaissance/` ; la photo
est découpée en cartes (OpenCV), puis chacune est comparée à ces empreintes.

- Quand une nouvelle extension sort : `npm run index`, puis `npm run build` (internet nécessaire). Cela
  ajoute aussi au catalogue les cartes que TCGdex ne rattache pas encore à un Pokémon, et celles qui
  n'ont qu'une fiche anglaise (marquées « en anglais »).
- Images absentes de TCGdex (`scripts/extra-images.mjs`) : malie.io en français pour les promos récentes, puis
  pokemontcg.io et TCGplayer en anglais, copiées dans `public/images/` (à conserver : pokemontcg.io ferme le
  1er mars 2027) ; sinon dans une autre langue de TCGdex.
- Après `npm run index`, relancer dans l'ordre `npm run series`, `npm run reflets` et `npm run versions`.
- Aucune source libre n'a d'image des reverses : le reflet affiché est dessiné par l'application.
- Reverses devinées en photo et au scan (`src/vision/foil.js`), à confirmer : seuils réglés sur deux vraies
  reverses seulement. Sans reflet visible sur la photo, une reverse passe pour une normale.
- Les cartes Dresseur et Énergie, et la centaine sans image nulle part (McDonald's français surtout), ne sont pas reconnues.
- La caméra en direct exige `localhost` ou une adresse en `https`. Sinon, « Utiliser une photo ».

## Organisation

- `src/data/` : les noms et la couleur de chaque génération, les plages de numéros des classeurs
- `src/lib/pokedex.js` : Pokémon, classeurs et recherche
- `src/lib/cards.js` : liste des cartes (API TCGdex) et filtre
- `src/lib/collection.js` : cartes possédées, sauvegarde et calcul des pages
- `serveur/serveur.mjs` : sert l'application, garde la collection, relie les téléphones
- `api/` et `serveur/en-ligne.mjs` : la même chose, hébergée sur Vercel
- `src/lib/sync.js` et `collectionData.js` : synchronisation et fusion entre appareils
- `src/vision/` : reconnaissance des cartes (détection, empreinte, comparaison)
- `scripts/build-index.mjs` : préparation des empreintes
- `src/hooks/` : la navigation par l'URL et la génération mémorisée
- `src/components/`, `src/pages/` : l'interface
- `src/index.css` : tout le style, clair et sombre selon le réglage de l'appareil, ou au choix (`src/lib/theme.js`)

Pour changer la répartition des classeurs, il suffit de modifier `src/data/binders.js`.
Les plages doivent se suivre et couvrir tous les numéros.

## Sources en ligne

- Versions de chaque carte pour les master sets : `public/reconnaissance/versions.json`, par `npm run versions`, à relancer
  après `npm run series` et `npm run reflets` (`src/lib/master.js` fait les comptes).
- Reflets : [malie.io](https://malie.io), copiés dans `public/reflets/` par `npm run reflets` (`scripts/build-foils.mjs`,
  puis `src/lib/foils.js` choisit celui d'une carte). À relancer quand une série sort, après `npm run index`.
- Cartes : [TCGdex](https://tcgdex.dev), sans compte ni clé. Les cartes de Pokémon Pocket sont exclues.
- Illustrations des Pokémon : dépôt PokeAPI/sprites.
