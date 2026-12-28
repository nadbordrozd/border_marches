# Hero portrait asset contract

Status: in use (bead border_marches-bzc.295). The user asked for "nice hero
portraits. Bigger, higher res. Like in H2. Maybe not as fancy as the baldurs
gate portraits but, like, halfway there" (2026-12-28).

## Inventory

- `public/assets/portraits/large/named-<id>.png`, 160 x 192: one picture for
  each of the 48 named heroes (`NAMED_HEROES`), full bleed, with a
  background. Manifest key `portrait-large-<id>`.
- `public/assets/portraits/face/named-<id>.png`, 96 x 96: a crop of the same
  master, not scaled, for small slots: drawn at 48 CSS px it is one art pixel
  per device pixel on a 2x screen. Manifest key `portrait-face-<id>`.
- Set `hero-portraits`; both outputs of a hero come from one accepted take.
- `src/ui/hero-portrait.ts` draws them (bead bzc.297). The large one stands
  1:1 in its gold frame on the hero sheet, in the tavern, the level-up
  window, the meeting and at the end of a game; the face at 96 or 48 CSS px
  everywhere else (a 1x screen smooths the 48 px one). They are no part of
  the first download ([LOADING.md](../../design/LOADING.md)), about 12 KB and
  5 KB each: a screen loads what it shows, and the player's own heroes and
  the tavern's guests are fetched ahead.
- The 48 x 48 portraits (set `named-heroes`) and the class portraits stay.

## Style

An exception to the bold chibi style, like the painted towns: many tones,
fine pixel clusters, no thick outlines, warm light from the upper left, a
soft background darker than the face.

## The people

- Each hero is the person of their 48 px portrait: age, sex, face, headgear,
  class costume and one accessory. The recipe's subject describes them.
- No two alike: vary age, expression and the way the head turns. Warm humour,
  not grimness: the Restless are charming, goblins cheeky, Candy's
  nutcrackers painted wood, the Lost World wears leopard print.
- Each stands in a spot of their own in the faction's world.

## Recipe

`create-image-pixen`, `lineless`, `highly detailed`, background on, no
fragments. The whole prompt is the subject:

```text
Portrait of <person>. <Behind them, one place>. Classic 1990s fantasy strategy
game hero portrait, head and shoulders filling the frame, three-quarter view,
painterly shading with rich warm light from the upper left, detailed
expressive face with character, dark soft background, full bleed picture to
every edge, no frame, no text
```

About US$0.0065 a take; the 48 took 86 takes (US$0.56).

What worked:

- Naming the mood and one feature of the face ("one eyebrow raised and a
  knowing bargaining smile") and the turn ("head turned to the left").
- "The whole hat and plume fit in the picture with sky above them", for tall
  hats.
- "Made of painted wood, like a carved marionette" for a young nutcracker
  with a face of their own. The word nutcracker alone gives the same white
  beard to everyone, ladies too.
- Accessories worn or standing beside the face, not held: no hands to spoil.

What did not:

- Words are taken literally: a nose "like a crane's beak" is a beak, "falls
  off his horse" brings the horse, "lit by a violet candle" paints a candle on
  her cheek.
- A young scholar in round spectacles and a wizard's hat is another book's
  hero. Give such a person a beard, a trade, a different collar.
- Strong women come out as men unless the prompt says "woman" and gives a
  feminine face. Young dwarfs get elf ears unless hair covers them.
- "Dark" twice (a dark cave, a dark vignette) can bring a black frame.

## Acceptance

Look at every take at native size and three times enlarged, then at the
faction side by side:

- Eyes match and look somewhere; teeth, ears and hands are whole.
- The hat is inside the picture when the hat is the point.
- No frame, no letters, no second person.
- True to the person, and not a twin of anyone in the faction.
- The crop holds the eyes, the headgear's lower part and the chin, and reads
  at half size.
