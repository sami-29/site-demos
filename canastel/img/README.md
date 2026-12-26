# Photos de Canastel : emplacements prêts

La page contient 7 emplacements `<img data-photo="…">`. Tant qu’une photo n’est pas là, un visuel génératif (SVG) s’affiche : jamais d’image cassée.

## Comment ajouter une photo

1. Déposer le fichier JPEG ici, sous le nom exact ci-dessous (ex. `img/devanture.jpg`).
2. Ajouter son nom (sans `.jpg`) dans `img/photos.json`, ex. `["devanture", "cornet-citron"]`.
3. Mettre à jour le `width`/`height` de la balise `<img>` si le ratio diffère (évite le décalage de mise en page).

La page ne demande que les photos listées dans `photos.json`, pour ne produire aucune erreur 404.

Idéalement : vraies photos de la boutique (avec l’accord du glacier). Sinon, photos libres de droits en attendant.

| Fichier | `data-photo` | Où | Format | Plan voulu | Recherche stock (Unsplash / Pexels) |
|---|---|---|---|---|---|
| `cornet-citron.jpg` | cornet-citron | Section « Le citron » | 4:5, 1200×1500 | Un cornet de glace au citron tenu à la main, lumière de plein soleil | `lemon sorbet cone`, `lemon gelato cone sunlight` |
| `devanture.jpg` | devanture | Boutique (grande) | 4:3, 1600×1200 | La devanture de Canastel, 4 bd Gambetta, enseigne lisible | (photo réelle uniquement : ne pas remplacer par un stock) |
| `vitrine.jpg` | vitrine | Boutique | 4:5, 1200×1500 | La vitrine réfrigérée des bacs de glace | `gelato display case`, `ice cream counter tubs` |
| `agua-limon.jpg` | agua-limon | Boutique | 4:5, 1200×1500 | Un verre d’agua limón, condensation, tranche de citron | `agua de limon glass`, `lemonade glass ice` |
| `horchata.jpg` | horchata | Boutique | 4:5, 1200×1500 | Un verre d’horchata bien blanche | `horchata glass`, `horchata de chufa` |
| `turron.jpg` | turron | Boutique | 4:5, 1200×1500 | Une boule de glace au turrón (nougat) | `turron ice cream`, `nougat gelato scoop` |
| `a-emporter.jpg` | a-emporter | Boutique | 4:5, 1200×1500 | Un pot de glace à emporter (½ L ou 1 L) | `ice cream tub takeaway`, `gelato pint` |

Traitement conseillé : JPEG qualité ~78, 1200–1600 px de large, < 250 Ko. Les images sont en `object-fit: cover`, cadrer le sujet au centre.

## Filled so far (Pexels license, free, no attribution required)
- cornet-citron: https://www.pexels.com/photo/3584880/
- agua-limon: https://www.pexels.com/photo/21574963/
- horchata: https://www.pexels.com/photo/34477395/
- vitrine: https://www.pexels.com/photo/34232605/
Still placeholder: devanture (needs the real shopfront), turron, a-emporter.
