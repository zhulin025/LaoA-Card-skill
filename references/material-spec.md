# Material map specification

## Texture set

Generate the following files for both `front` and `back`:

- `<side>-albedo.webp`: sRGB color, no baked interactive highlight.
- `<side>-height.png`: grayscale continuous relief, dark is low and light is high.
- `<side>-normal.png`: tangent-space RGB normal derived from the final height field.
- `<side>-roughness.png`: grayscale, dark is glossy and light is rough.
- `<side>-foil.png`: grayscale holographic influence mask.

All files for one side must have identical dimensions, aspect ratio, crop, and orientation.

## Height construction

Combine three frequency bands instead of treating brightness as literal depth:

1. Broad form: gentle subject and frame separation.
2. Medium relief: clothing folds, clouds, ornaments, borders, and facial volume.
3. Fine detail: engraved lines, paper texture, and small highlights.

Keep the neutral card surface near middle gray. Use soft transitions between semantic regions. Avoid hard subject silhouettes unless the printed design itself has a hard embossed edge.

Correct these common failures manually or with masks:

- dark eyes or hair becoming holes;
- bright sky or skin becoming the highest object;
- cast shadows being interpreted as recessed geometry;
- text gaining noisy, uneven height;
- border corners becoming warped.

## Normal map

Derive the normal map from the approved height map. Keep it tangent-space and mostly blue. Reduce strength when outlines sparkle or fine texture aliases during movement.

## Roughness map

Use material meaning:

- paper and fabric: medium to high roughness;
- ink: slightly smoother than paper;
- polished border, varnish, and foil: low roughness;
- skin: medium roughness, never mirror-like.

Do not make roughness a simple inverse copy of luminance.

## Foil mask

Prefer borders, titles, symbols, metal, varnished accents, and explicitly requested areas. Keep faces, ordinary fabric, and broad backgrounds near zero unless the intended card stock is fully holographic.

## Runtime ranges

- Parallax scale: `0.008-0.018`
- Vertex displacement: `0.012-0.026`
- Normal strength: `0.25-0.55`
- Desktop POM layers: `12-18`
- Mobile POM layers: `8-12`

Increase only one depth signal at a time. Strong POM plus strong displacement produces rubbery surfaces.
