# Photos à fournir — Markalan

The page has six photo slots. Until a file exists, each slot shows a generative brass "hair strands" canvas with the caption "photo à venir"; no broken image is ever shown.

## How to add a photo
1. Save the file as `img/<name>.jpg` (names below), ideally 1600 px on the long side, JPEG quality ~75, under 300 KB.
2. In `index.html`, add the name to the `data-photos` attribute of `<div class="shots">`, separated by spaces, e.g. `data-photos="interior-wide facade"`.
   Only listed photos are requested, so missing files never cause 404s.
3. Prefer real photos of the salon (Instagram / Planity, with the owner's permission). Stock photos are only for the pitch and must be replaced before going live.

| Slot (`data-photo`) | File | Ratio | Wanted shot | Free stock search terms (Unsplash / Pexels) |
|---|---|---|---|---|
| `interior-wide` | `img/interior-wide.jpg` | 16:10, large | The salon seen wide: chairs, mirrors, lighting | "luxury hair salon interior", "barbershop interior dark", "salon chairs mirrors warm light" |
| `barber-at-work` | `img/barber-at-work.jpg` | 4:5 portrait | A men's cut in progress, hands and scissors visible | "barber cutting hair scissors", "men haircut close up", "hairdresser hands scissors" |
| `coiffure-femme` | `img/coiffure-femme.jpg` | 4:5 portrait | A finished women's style, seen from behind or three-quarter | "woman hairstyle back view salon", "blowout finished hair", "hair styling salon woman" |
| `beard-detail` | `img/beard-detail.jpg` | 1:1 | Beard trim or straight-razor detail | "beard trim razor close up", "barber beard shaping", "straight razor shave" |
| `facade` | `img/facade.jpg` | 1:1 (16:9 on mobile) | The shopfront at 21 avenue du Maréchal Foch | Real photo only (no stock): the actual facade, or Google Street View as a reference |
| `tools` | `img/tools.jpg` | 1:1 (16:9 on mobile) | Scissors, combs, razor laid out on the counter | "barber tools flat lay", "hairdressing scissors comb", "barber tools dark background" |

Each `<img>` also has a `data-alt` description, applied once the photo loads. Update it if the real photo shows something else.

Palette note: the brass, near-black and night-blue palette was chosen without seeing the real interior (photos were not reachable). Once real photos arrive, check that the palette sits well next to them.
