# Charte graphique de Parapente Colombia

À lire avant de créer ou modifier un écran, une carte cadeau, un visuel Instagram ou un email.

| Fichier | Contenu |
|---|---|
| `README.md` | Les règles |
| `charte.html` | Planche d'exemples (couleurs, titres, boutons, composants). À ouvrir dans un navigateur |
| `images/` | Captures de la planche et du site |

**Source des valeurs : `site/src/styles/tokens.css`.** La planche lit ce fichier directement. En cas d'écart avec ce document, `tokens.css` a raison ; corriger ce document.

![Planche](images/charte.jpg)

## L'esprit

Vif, joyeux, un peu funky, avec un petit côté années 2000 optimiste. Féminin et assumé : la patronne est une championne, son rose n'est pas timide. Les photos de vol restent la vedette.

- **Oui** : grands aplats de couleur franche, photos réelles à bords droits, titres ronds, beaucoup d'espace, textes courts.
- **Non** : bleu marine « scolaire », pastels ternes, dégradés, halos néon, effet verre, look SaaS ou « IA », emojis, photos de banque d'images.

## Couleurs

La palette s'inspire de [BGD](https://www.flybgd.com/), la marque des voiles de Nathalia : le magenta et le turquoise de leur charte, le cyan, le jaune et le violet de leurs voiles. Ce sont nos propres teintes. Ne pas reprendre leur logo ni leurs photos.

| Variable | Valeur | Rôle |
|---|---|---|
| `--pink` | `#e0007a` | Couleur principale : haut des pages, boutons secondaires pleins, sélections, petites marques |
| `--pink-deep` | `#b80064` | Survol du rose |
| `--yellow` | `#ffd400` | Action principale (réserver), bandeau cadeau |
| `--yellow-strong` | `#ffb800` | Survol du jaune, trame de points |
| `--cyan` | `#2cc9f0` | Bandes fines et vives, comme celle des réseaux sur téléphone |
| `--sky` | `#cdf1fc` | Fond des sections claires, éléments sélectionnés |
| `--sky-strong` | `#8fdff7` | Survol sur fond clair |
| `--sky-line` | `#7ccbe4` | Filets sur fond ciel |
| `--teal` | `#007565` | Liens et petites informations |
| `--red` | `#d0103a` | Carte cadeau novia o novio uniquement |
| `--plum` | `#430c57` | Pied de page |
| `--ink` | `#2a1033` | Titres et textes. Jamais de noir pur |
| `--ink-soft` | `#5b4569` | Textes secondaires |

Les couleurs des logos (WhatsApp, YouTube, Instagram…) ne changent jamais. Le tricolore jaune, bleu, rouge est réservé au filet du pied de page et à la carte cadeau familia.

### Dosage

1. Un seul grand aplat rose par page, en haut.
2. Ensuite, alterner fond blanc et fond ciel.
3. Un bandeau jaune au plus par page.
4. Le violet ferme la page, il ne sert pas ailleurs en grande surface.

### Contrastes

Minimum 4,5:1 pour le texte. Combinaisons vérifiées :

| Texte | Fond | Contraste |
|---|---|---|
| Blanc | Rose | 4,7 |
| Blanc | Rouge | 5,5 |
| Encre | Jaune | 12,0 |
| Encre | Cyan | 8,8 |
| Turquoise | Blanc | 5,6 |
| Turquoise | Ciel | 4,7 |
| Encre douce | Ciel | 7,0 |

À éviter pour du texte : jaune sur rose (3,3), rose sur ciel (3,9), blanc sur jaune ou sur cyan.

## Typographie

- **Titres : Fraunces**, graisse 600, réglage `SOFT` à 100. Ses formes rondes rappellent les lettres du logo.
- **Textes : Hanken Grotesk**, 17 px sur le site, 15 px pour les petits textes.
- Titres en minuscules avec une majuscule au début. Pas de titres tout en capitales.
- Deux polices, pas une de plus.

## Formes et espace

- Photos à angles droits, sans cadre ni ombre, sauf sur la carte cadeau. Boutons, champs et fiches : coins à peine adoucis (4 px).
- Ombre réservée aux objets posés sur la page, comme la carte cadeau.
- Séparer avec des filets fins et de l'espace plutôt qu'avec des boîtes. Le cadre blanc est réservé aux fiches de l'équipe et aux formulaires.
- Mobile d'abord. Toute zone cliquable fait au moins 44 × 44 px.

## Composants

- **Bouton jaune** (`.btn`) : l'action principale, réserver.
- **Bouton rose** (`.btn--dark`) : action secondaire, sur fond blanc, ciel ou jaune. Jamais sur fond rose.
- **Bouton à contour** (`.btn--line`) : alternative discrète à côté d'un bouton plein.
- **Bouton vert** (`.btn--whatsapp`) : WhatsApp uniquement.
- **Fiche d'équipe** : photo en portrait à gauche ; à droite, nom, une phrase, réseaux.
- **Réseaux** : logo en couleur suivi du compte court (`@parapente_colombia`). En haut du site, les trois logos seuls : à droite du logo de l'agence sur ordinateur, dans un bandeau cyan sur téléphone.

## Cartes cadeaux

![Cartes cadeaux](images/cartes-cadeaux.jpg)

Format A6 couché. En haut, la même photo pour toutes : un tandem de dos, filtre bleu cyan, soleil couchant derrière la crête. En bas, un aplat de couleur avec le texte. Dessin dans `site/src/scripts/gift-card-canvas.ts`, couleurs lues dans `tokens.css`.

| Modèle | Aplat | Éléments propres |
|---|---|---|
| Clásica | Rose, texte blanc | Aucun |
| Cumpleaños | Jaune, texte encre | Fanions et ballons |
| Novia o novio | Rouge, texte blanc | Bande rose, cœurs, photo du client en cœur |
| Parcero o parcera | Cyan, texte encre | Frise de chiva |
| Familia | Turquoise, titre jaune, texte blanc | Liseré du drapeau colombien (jaune deux fois plus large) |

- Photo du client : en portrait, bord blanc et ombre, à cheval sur le paysage et l'aplat.
- Sans photo du client : pas de cadre, le paysage reste seul et les noms passent à droite.
- Pas de voile dessinée.
- Jaune sur turquoise (3,9) : uniquement pour le grand titre.
- La photo de fond (`site/src/assets/images/tarjeta-tandem-atardecer.jpg`) vient de Medellín et a été retouchée : filtre, soleil ajouté, marques effacées. À remplacer si l'agence fournit une photo équivalente prise à Ruitoque.

## Photos

- De vraies photos de l'agence : passagers souriants, vol, paysages de Santander. Visages visibles.
- Lumière naturelle, couleurs d'origine. Pas de filtre ni de texte incrusté, sauf le fond des cartes cadeaux.
- Accord de la personne avant de publier. Toujours un texte alternatif en espagnol et en anglais.

## Ton

En espagnol, on tutoie. Phrases courtes, chaleureuses et concrètes : « Vuela sobre Santander », « No te quedes viendo, vuela ». Un seul titre de palmarès à la fois. L'anglais est réécrit pour sonner juste, pas traduit mot à mot.

## Changer une couleur

1. Modifier `site/src/styles/tokens.css`. Ne pas écrire de couleur en dur dans les composants.
2. Vérifier les contrastes, puis ouvrir `charte.html` et le site sur téléphone et ordinateur.
3. Mettre à jour les tableaux ci-dessus et les captures.

## Aperçu du site

| Ordinateur | Téléphone |
|---|---|
| ![Accueil sur ordinateur](images/accueil-ordinateur.jpg) | ![Accueil sur téléphone](images/accueil-telephone.jpg) |
