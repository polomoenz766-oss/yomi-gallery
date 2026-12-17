# Yomi — galerie de manga

Application web front-only (HTML/CSS/JS vanilla, zéro dépendance, zéro build) : galerie de couvertures, page détail avec tags, lecteur de pages, recherche, filtres, favoris. Le contenu et les images sont des exemples générés localement (SVG) : aucune donnée externe, aucun appel réseau.

## Lancer dans Spck Editor

1. Ouvre le dossier du projet dans Spck.
2. Lance la prévisualisation sur `index.html`.

Ça marche aussi en ouvrant `index.html` directement dans un navigateur (aucun serveur requis, tout est en chemins relatifs).

## Fonctionnalités

- Grille de couvertures avec titre, tags, nombre de pages, date, nombre de favoris.
- Recherche instantanée (titre, artiste, groupe, parodie, personnages, tags, id). Plusieurs mots = tous doivent être présents ; `-mot` exclut les résultats qui contiennent `mot` (ex. `lune -horreur`).
- Filtres par tags cumulables (clic sur un chip dans les cartes ou la barre de filtres), barre de filtres actifs avec suppression.
- Pages de tags : `#/tag/<nom>` liste toutes les galeries qui portent ce tag, cet artiste, ce groupe, cette parodie, ce personnage ou cette langue. Les chips de la page détail sont des liens vers ces pages.
- Tri : récents, populaires, titre A–Z, nombre de pages.
- Pagination (24 par page).
- Page détail : couverture, métadonnées, toutes les vignettes de pages (clic = ouvre le lecteur à cette page), section « Galeries similaires » (les 6 galeries qui partagent le plus de tags, classées par nombre de tags communs puis par favoris).
- Lecteur : mode page par page (zones cliquables gauche/droite, flèches clavier) ou défilement continu ; reprise automatique à la dernière page lue (par galerie, en localStorage).
- Favoris persistants (localStorage), vue Favoris.
- Routage par hash : `#/`, `#/favorites`, `#/tag/<tag>`, `#/g/<id>`, `#/g/<id>/read/<page>` — les liens sont partageables et le bouton retour du navigateur fonctionne.

## Remplacer les données d'exemple

Tout le catalogue est dans `js/data.js`, construit par `buildLibrary()`. Pour utiliser tes propres données, remplace (ou alimente) `LIBRARY` avec des objets de cette forme :

```js
{
  id: 300001,               // nombre, unique
  title: 'Titre',
  parody: 'Original',       // ou ''
  group: 'Studio',          // ou ''
  artist: 'Nom',
  characters: ['Hina'],     // ou []
  tags: ['aventure', 'romance'],
  language: 'Français',
  pages: 24,                // nombre de pages
  favorites: 12000,
  uploaded: '2025-03-01T00:00:00.000Z',
  palette: [210, 340]       // deux teintes HSL pour les placeholders
}
```

`tagSet` et `haystack` (index de recherche) sont calculés après coup ; si tu fournis tes propres entrées, recalcule-les ou laisse `buildLibrary()` faire l'assemblage à partir de tableaux de mots.

Pour de vraies images, remplace `coverImage(entry)` et `pageImage(entry, n)` dans `js/images.js` par tes URL ou chemins (ex. `covers/<id>.jpg`, `pages/<id>/<n>.jpg`) — le reste de l'application ne change pas.

## Structure

```
index.html        page unique, squelette + scripts
css/style.css     thème sombre, responsive
js/data.js        catalogue mock déterministe (60 entrées)
js/images.js      génération des placeholders SVG (couverture + pages)
js/app.js         état, routage, rendu, favoris, lecteur
```