# Renderer contract

## Geometry

- Use separate subdivided front and back planes.
- Offset the planes slightly from the center.
- Add one thin rounded card body between them.
- Keep the edge depth visually subordinate to the artwork.

## Material

The front and back shader must consume albedo, height, normal, roughness, and foil textures.

Apply operations in this order:

1. sample height and compute parallax UV;
2. sample aligned material maps using the parallax UV;
3. reconstruct the tangent-space normal;
4. calculate diffuse and roughness-aware specular light;
5. add restrained Fresnel;
6. add view-dependent holographic color multiplied by the foil mask;
7. convert to the display color space.

Do not add a separate visible subject plane or duplicate shadow plane.

## Interaction

- Use pointer movement for a small damped tilt and a moving local light.
- Use drag or an explicit control for front/back rotation.
- Keep zoom damped and clamped.
- Reset pointer light and tilt smoothly when the pointer leaves.
- Respect `prefers-reduced-motion`.

## Quality tiers

Desktop high quality:

- plane subdivisions near `96x128` or higher;
- `12-18` POM samples;
- device pixel ratio capped at 2.

Mobile quality:

- plane subdivisions near `64x88`;
- `8-12` POM samples;
- reduced displacement and foil intensity when frame time is unstable.

## Acceptance

- At rest, the albedo remains recognizable and undistorted.
- No doubled character outline is visible.
- Relief moves continuously across subject and background.
- Highlights reveal local form instead of sliding as a flat overlay.
- Foil remains inside the intended mask.
- Extreme angles show a thin card edge without detached planes.
- Front and back maps stay upright and aligned.
