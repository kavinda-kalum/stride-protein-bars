STRIDE: 7-flavour protein bar site (v2)

Open it through a web server, not by double-clicking:
  cd this folder, then run  python -m http.server 8000  and open http://localhost:8000
Or upload the folder to GitHub Pages or Netlify as it is.

index.html                 page structure (HTML)
style.css                  all styles
script.js                  all behaviour (ES module)
assets/fonts/              Archivo Black, Inter, DM Mono (woff2)
assets/stride-sheet.webp   front and back of all 7 wrappers + ingredient cut-outs (sprite sheet)
assets/three/              three.js 0.160 (the 3D bars)
assets/lenis.mjs           Lenis 1.3 smooth scrolling (desktop)

Prices are placeholders (Sri Lankan rupees): Rs 899 a bar, 3-pack Rs 2,250 (save Rs 447).
Edit them in index.html and script.js (search for "Rs ").
