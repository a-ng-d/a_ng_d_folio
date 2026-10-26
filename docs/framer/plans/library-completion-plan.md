# Compléter la bibliothèque Dreamlike Components (audit des manques + skill)

## Contexte

Le hub *Dreamlike Components* (projet Framer `z1Ukq1RlCci5zTpT0Bvm`) sert de vitrine. Plusieurs composants y sont déjà vendus à l'unité sur le Marketplace : Dreamlike Landscape (accepté), Particles, Buttons, Carrousel et Scrolling Text. Le portfolio a récupéré ses composants spécifiques : Header, Footer, Navigation, Universe Menu, Page Wash…

L'objectif est que la bibliothèque tienne la comparaison avec les références du marché : Frame Ultra (309 composants), FramerKit (500+ sections), Pagifye (1 200+), Frameblox (200+ sections), et les composants unitaires comme UltraMarquee, Accordion Pro ou FeatureTabs. On ne veut pas les battre sur le volume : on met le **craft** au premier plan, mais **accessible à tous**, dans un style qui se décline.

Décisions prises avec toi :
- **Public, en deux temps** :
  1. le socle « craft et portfolio » ;
  2. un pack « marketing » dans le même style.
- **Format, les deux** :
  - un kit complet remixable et payant (template) ;
  - les composants phares vendus à l'unité, pour attirer vers le kit.

Le travail de complétude va durer. Un **skill** en garde la méthode, le style et les règles de revue.

## État actuel du hub (lu le 2026-10-23)

- **Composants natifs**
  - Actions : Button, Label, Text Link.
  - Contenants : Content Container, Link Container, Rich External Link, Asset Container.
  - Médias : Figure, Figure Group, Text Figure, Figure Gallery.
  - Sections et défilement : Block (8 mises en page), Scrolling Text, Project Slide.
  - Champs : Dropdown (Option, List), Switch.
  - Scène : Scene Panel, Dreamlike Pattern.
- **Code** : Dreamlike Landscape, Scene Cue, Scene Link, Dreamlike Pattern Engine, Ambience Readout, Soundscape, Blob Cursor, Page Wash, Interaction Feel, Scroll Backdrop, Slide Stepper, Project Slider, Lucide Icon, Lottie, Lazy Image, Design Tokens. Il y a aussi les overrides « Feel » (Button, Text Link, Option, Switch, Asset Container) et Dropdown.
- **Styles** :
  - 17 couleurs, avec les variantes Dark faites en *variantes de composant* ;
  - 13 styles de texte en Sora et Rubik.
- **Pages et CMS** : une seule page (`/`), aucune collection CMS.

**Forces distinctives**, que les concurrents n'ont pas :
- un fond génératif 3D (paysage, particules) ;
- une ambiance en direct (météo et heure réelles) ;
- le son (Soundscape) ;
- un « feel » d'interaction cohérent sur tout le kit (shake au survol, anneau de focus, pression) ;
- des transitions de page (Page Wash).

## Liste des manques (priorisée)

Chaque élément suit le même canon : variantes Light/Dark, breakpoints desktop, tablette et mobile, overrides Feel, `prefers-reduced-motion`, accessibilité (clavier, ARIA), et textes localisables.

### P0 — Rassurer : les fondations attendues d'un kit sérieux
1. **Thème natif clair/sombre** : basculer les Dark *variantes* vers des Color Styles light/dark de Framer, pour qu'un acheteur passe tout le site en sombre d'un réglage.
2. **Presets de palette** : Creamy Sun, Soft Wind, Candy Floss et Night, documentés, avec la marche à suivre pour en créer un.
3. **Échelles documentées** : espacements, rayons, ombres, mouvement (durées et easings, dont `cubic-bezier(.03,.85,.36,1)`).
4. **Page Style Guide** dans le kit : couleurs, typographie, espacements et icônes.
5. **Page Getting Started / Read me** : installation, remix, rebranding en cinq minutes, localisation, licence et crédits.
6. **Page de documentation par composant** : démo, tableau des props et recettes, sur le modèle de la page du hub.
7. **Conformité Marketplace** de tout le catalogue (règles du skill ci-dessous). En tête : **Lucide Icon et Lottie chargent depuis esm.sh**, et la légende du hub cite encore « Universe ».
8. **Changelog et version** visibles, plus un badge « Marketplace approved ».

### P1 — Socle craft et portfolio (premier temps)
- **Navigation générique**, déclinée depuis les composants du portfolio :
  - Navbar avec menu mobile plein écran ;
  - Footer ;
  - Breadcrumbs, Pagination, Back-to-top ;
  - Table des matières à défilement ;
  - Barre d'annonce.
- **Overlays** :
  - Modal/Dialog, Drawer ;
  - Tooltip, Popover ;
  - Toast ;
  - Bannière cookies.
- **Champs et formulaires**, stylés sur les formulaires natifs Framer :
  - Text field, Textarea ;
  - Checkbox, Radio, Segmented control, Range slider ;
  - Chip et filtre (généralisé depuis le filtre du Work) ;
  - Recherche ;
  - Bloc newsletter ;
  - Formulaire de contact.
- **Médias** :
  - Lightbox de galerie ;
  - Lecteur vidéo custom, lecteur audio (dans l'esprit Soundscape) ;
  - Avant/après ;
  - Carrousel générique ;
  - Bloc de code.
- **Sections portfolio** :
  - Hero, avec des variantes sur Landscape et Pattern ;
  - Grille de projets ;
  - Carte d'étude de cas, en-tête de projet (aperçu date/type/rôles), navigation projet précédent/suivant ;
  - À propos ou bio ;
  - Timeline, une généralisation de la Story de _core ;
  - Galerie de shots sociaux (le futur `_side`) ;
  - Talks et articles ;
  - Contact ;
  - 404.
- **Signatures craft**, en composants à l'unité :
  - Text Reveal (lettres et mots) ;
  - Magnetic Button ;
  - Tilt Card 3D ;
  - Parallax Layers, à remettre dans le hub en version générique ;
  - Counter au scroll ;
  - Glitch Text ;
  - Grain/Noise Overlay ;
  - Gradient Mesh ;
  - Cursor Follower, une variante de Blob Cursor.
- **Templates CMS** : collections Projects, Shots, Talks et Articles, livrées avec leurs pages de détail.
- **Templates de pages complets** : Portfolio (home, work, cas, about, side, contact) et Résumé/CV.

### P2 — Pack marketing, même style (second temps)
- **Sections** :
  - Hero SaaS, logo cloud et marquee de logos (une extension de Scrolling Text) ;
  - Features : grille, onglets façon FeatureTabs, bento ;
  - Témoignages : carte, citation, slider ;
  - Pricing avec bascule mensuel/annuel, tableau comparatif ;
  - FAQ en accordéon ;
  - Stats ;
  - Étapes (process) ;
  - Équipe ;
  - Bannière CTA ;
  - Blog : liste et article ;
  - Changelog ;
  - Intégrations.
- **Templates** : Landing SaaS, Blog, Agence et studio, Événement.

### Packaging (les deux formats)
- **Kit remixable payant** : un projet Framer « Dreamlike Kit » qui contient les styles, tous les composants, les sections (pages « Sections » à copier-coller), les templates de pages et la documentation.
- **À l'unité** : on continue avec un projet produit par composant phare, sur le modèle de dreamlike-landscape et dreamlike-particles, qui renvoie vers le kit.

## Skill « dreamlike-library » (à créer à l'exécution, avec `anthropic-skills:skill-creator`)

Emplacement : `~/.claude/skills/dreamlike-library/`. Il réutilise le skill `framer` pour la CLI.

- `SKILL.md` : quand l'utiliser, et le workflow d'un composant :
  1. spécifier dans la checklist ;
  2. construire dans le hub ;
  3. faire la démo et la doc ;
  4. contrôler la conformité ;
  5. publier le hub ;
  6. vérifier le site publié ;
  7. créer le projet produit ;
  8. soumettre.
- `style.md` : l'ADN visuel et sonore.
  - Tokens de couleur et palettes ;
  - Sora/Rubik et l'échelle typographique ;
  - le feel d'interaction (shake au survol, focus ×1,125 avec un anneau clear water de 4 px, pression ×0,875, easing `.03,.85,.36,1`) ;
  - les entrées en apparition (onMount, décalage de 0,1 s) ;
  - le ton des textes (anglais, première personne, concret).
- `checklist.md` : la définition de « terminé » pour un composant : variantes Light/Dark, breakpoints, Feel, reduced motion, accessibilité, textes en props, aperçu statique, description des contrôles, page de doc, entrée au changelog.
- `marketplace-rules.md` : les règles apprises des revues automatiques.
  - Aucun code distant ni évalué à l'exécution (esm.sh, loader UMD) ; aucun import npm bare.
  - Pas de capteurs de mouvement.
  - Aucune écriture de style en dehors de la racine du composant.
  - Pas de `@ts-nocheck` : typecheck strict et globals déclarés.
  - `previewInEditor` désactivé par défaut.
  - Pause hors écran.
  - Un seul fichier si possible, et 1 Mo maximum par code file.
- `framer-gotchas.md` :
  - les imports relatifs se résolvent par dossier (sinon `!missing` casse le site publié) ;
  - toujours inspecter le module compilé avant de publier ;
  - les ids temporaires du DSL persistent dans la session ;
  - publier depuis une session neuve, deux fois ;
  - l'API ne change pas les chemins de page ;
  - vérifier avec Playwright (Chromium + SwiftShader).
- `catalog.md` : la liste des manques ci-dessus, avec leur statut (à faire, en cours, fait, publié), mise à jour au fil du travail.
- Scripts réutilisables : publication et vérification, swap d'instances, banc de comparaison visuelle.

## Phases d'exécution

1. Créer le skill, et y ranger les règles et scripts déjà éprouvés.
2. P0 :
   - corriger Lucide Icon et Lottie (embarquer le code, sans esm.sh) ;
   - thème light/dark natif et presets ;
   - pages Style Guide, Getting Started et Doc.
3. P1 par lots de 4 à 6 composants. Chaque lot se termine par une démo et un point avec toi.
4. Assembler le kit remixable avec les templates portfolio.
5. P2, le pack marketing.

## Vérification

- Pour chaque composant :
  - typecheck strict à 0 ;
  - module compilé inspecté (imports limités à `react` et `framer`) ;
  - publication du hub, puis Playwright sur le site publié : rendu, erreurs JS, requêtes externes, desktop/tablette/mobile, `prefers-reduced-motion`.
- Avant chaque soumission, relire la checklist et les règles Marketplace du skill.
- `catalog.md` à jour à la fin de chaque lot.
