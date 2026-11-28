# BP Solutions · Live LoFi Room

Start locally: `npm install`, then `npm run dev` in this directory.
Build: `npm run build`. Serve `dist/` over HTTP; opening index.html via file:// is not supported.
Tests: `npm test`.

The desk clock and lighting use one shared device-local Date snapshot every second.
Daylight fades in between 05:30 and 08:00 and out between 17:00 and 20:30.
These are artistic local-time transitions, not location-dependent astronomical sunrise/sunset times.
No location permission or external time service is used. Device timezone and daylight-saving changes are reflected automatically.

Look around in first person: drag (mouse or finger) or use the arrow keys while the 3D canvas has focus. The camera stays in place and only turns; the wheel walks forward and back in the viewing direction at constant height, limited to the free floor area (src/look.js, clampToRoom). The view buttons and clicks on screens or the phone jump to fixed standpoints.
Turning is limited per standpoint (src/navigation.js, VIEWS) so visitors never face the undecorated front wall. With "reduce motion" enabled, camera moves jump instead of gliding. Drag direction is one constant: DRAG_DIRECTION (-1: the view follows the mouse).

Geometry source: ../build_room.py and ../room_details.py.
Re-export from the parent directory:
`blender -b -P build_room.py -- preview_web.png 16 day --web`
This creates room_web.blend and web/public/room_rect.glb (rectangular room), leaving the original day/night .blend files intact.
The clock text is rendered dynamically by the web viewer; the Blender face is intentionally blank.

For local visual QA only, append `?previewHour=22` (0–23). This override is removed by the production build.

Rear-wall detail module: ../back_wall.py. Artwork and surface textures: src/back-wall-materials.js. Use the Rückwand button or ?view=wall to inspect it.
