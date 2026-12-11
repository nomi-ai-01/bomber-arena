BOMBER ARENA 3D  v3.0.0
=======================

DEPLOY (GitHub Pages)
 1. Purani repo ki SAARI files delete karo (game.js, view3d.js, UPGRADE_NOTES.txt, KAISE_ADD_KAREIN.txt, purani sw.js ...).
 2. Is zip ki saari files (index.html, style.css, sw.js, manifest.json, js/, lib/, models/, icons) upload karo.
 3. Pehli baar page 2 baar reload karo. Players ko "Update available" button milega.
 4. Jab bhi koi file badlo: sw.js mein  const V='3.0.0'  aur js/config.js mein VERSION dono ka number badlo (jaise 3.0.1).

FIREBASE (leaderboard)  - Realtime Database > Rules mein yeh paste karke Publish karo:
{
  "rules": {
    ".read": false,
    "scores": {
      ".read": true,
      ".indexOn": ["s", "w"],
      "$id": {
        ".write": "!data.exists()",
        ".validate": "newData.hasChildren(['n','s']) && newData.child('n').isString() && newData.child('n').val().length >= 1 && newData.child('n').val().length <= 12 && newData.child('s').isNumber() && newData.child('s').val() > 0 && newData.child('s').val() <= 60000 && (!newData.hasChild('w') || newData.child('w').isString())"
      }
    }
  }
}
 (js/storage.js mein LB_URL apna Firebase URL rakho. Bina server ke koi bhi leaderboard 100% cheat-proof nahi hota.)

TEST
 - Browser console mein:  bomberSelfTest()   -> 28 stages x 6 seeds, 49 model files, icons, translations check.
 - Node (bina browser):  node tests/stages.mjs   node tests/unit.mjs   node tests/sim.mjs

NAYA HERO ADD KARNA
 1. Model file models/ mein rakho: Naam.glb  (ya purani tarah Naam.gltf + Naam_Texture.png; phir js/config.js ki OLD_GLTF list mein naam likho).
 2. js/config.js > HEROES mein ek h('id','Name','Naam','rare',{t:'coins',n:300},{spd:0.5, passive:'...'}) line.
 3. Animation names: Idle/Walk/Death/Dance (ya Flying_Idle/Fast_Flying) - prefix "CharacterArmature|" khud hat jata hai.
 Free models: quaternius.com, kenney.nl (CC0), poly.pizza (license dekho).

NAYA STAGE ADD KARNA  : js/config.js > STAGES mein st(worldIndex,'Name',{w,h,shape,pat,dens,n,types,spd,shr,mission,gim,par}) .
 Generator (js/stages.js) khud solvable layout banata hai aur bomberSelfTest() check karta hai.

MODELS KA SIZE KAM KARNA (optional, internet wala computer par)
 npx @gltf-transform/cli optimize models/X.glb models/X.glb --compress quantize --texture-compress false
 (quantize ke liye extra decoder nahi chahiye.)

KAHAN KYA HAI
 js/config.js   data (worlds, 28 stages, 24 heroes, items, achievements)   js/stages.js  layout generator
 js/engine.js   game rules (pure, DOM nahi)   js/ai.js  enemy AI   js/render3d.js  three.js   js/render2d.js  WebGL na ho to fallback
 js/ui.js       menus + HUD   js/main.js  game loop, progression   js/audio.js  music+sfx   js/storage.js  save + leaderboard

CREDITS: 3D models Quaternius (CC0).

TESTING NOTES (sach)
 - Test headless Chromium (software WebGL) mein hua: har screen, 28 stages, 5 modes, 24 heroes, boss attacks, controls (keyboard/joystick/dpad/swipe).
 - Asli phone par FPS/touch feel aur insani difficulty balance test NAHI hua. Phone par khel kar Settings > Graphics (Low/Medium) aur Bot difficulty tune karo.
 - Mini-map nahi banaya (optional tha). Urdu script nahi, sirf Roman Urdu. Fonts system fonts hain (internet fonts offline nahi chalte).
