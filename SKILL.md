---
name: laoa-card
description: Turn supplied front and optional back artwork into a portable interactive 3D card website using continuous-relief PBR material maps, parallax occlusion, restrained displacement, moving light, localized foil, and a thin physical card edge. Use when a user asks to create a 3D, embossed, holographic, foil, tarot, collectible, or trading-card webpage from flat raster artwork while preserving the source image and avoiding cutout-layer or pop-up-paper effects.
---

# LaoA-Card

Create a coherent 2.5D relief card from the complete artwork. Keep the printed image intact; derive material response from aligned maps instead of moving a cutout subject above the card.

## Required references

Read `references/material-spec.md` before generating maps. Read `references/renderer-contract.md` before editing or replacing the renderer.

## Workflow

1. Locate the target project.
   - Reuse a compatible project when it already has a Three.js card renderer and a material-map registry.
   - Otherwise run `python scripts/clone_starter.py --target <absolute-path>` and install its dependencies.
2. Inspect the supplied artwork. Preserve its identity, text, composition, crop, and aspect ratio.
3. Save the original inputs non-destructively outside generated output.
4. Generate the runtime texture set:

   ```bash
   python scripts/generate_material_maps.py \
     --front <front-image> \
     --back <back-image> \
     --output <project>/public/assets/card
   ```

   Omit `--back` only when the user accepts the starter back.
5. Inspect the generated height, normal, roughness, and foil maps. Refine only the map that is wrong; never repaint the source artwork to fix material response.
6. Validate the complete set:

   ```bash
   python scripts/validate_material_maps.py --input <project>/public/assets/card
   ```

7. Register the texture directory in the renderer. Keep all maps for one side pixel-aligned and derived from the same final albedo.
8. Render with continuous relief:
   - parallax occlusion for internal depth;
   - restrained vertex displacement for broad form;
   - normal and roughness maps for local lighting;
   - a foil mask for localized holographic response;
   - separate front/back planes and a thin rounded card edge.
9. Run lint and production build. Start or reuse the local development server.
10. Verify desktop and narrow mobile views:
    - no doubled edges or detached subject plane;
    - relief stays continuous while tilting;
    - highlights follow surface detail and pointer light;
    - foil appears only in masked regions;
    - the card remains thin at edge angles;
    - the back is upright;
    - interaction remains smooth.

## Guardrails

- Never use a generated foreground cutout as the default depth mechanism.
- Never shift the subject independently from the printed card.
- Never create depth by duplicating and offsetting a black silhouette.
- Keep displacement subtle. Prefer convincing light response over exaggerated geometry.
- Do not infer physical height from brightness alone when that produces inverted faces, text, or shadows. Correct the height map with masks or a depth source.
- Apply holographic color through the foil mask, surface normal, view angle, and roughness. Do not cover the whole image with uniform rainbow bands.
- Keep the original image unchanged and separately recoverable.
- Use quality tiers: fewer POM samples and lower geometry density on mobile.
- Do not publish or deploy unless the user explicitly requests it.

## Bundled resources

- `scripts/generate_material_maps.py`: deterministic baseline map generator.
- `scripts/validate_material_maps.py`: alignment, dimensions, modes, and dynamic-range checks.
- `scripts/clone_starter.py`: copies the portable Vite + React + Three.js starter.
- `references/material-spec.md`: map semantics and refinement rules.
- `references/renderer-contract.md`: shader, geometry, interaction, and performance contract.
- `assets/starter/`: working continuous-relief card app.
