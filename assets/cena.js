/* Cena 3D do topo: a Skybase de verdade (blocos do mundo do clipe, modelos oficiais, comprimida em Draco)
   + o Steve do canal (skin oficial). Carrega com defer: os botões da página nunca esperam por este arquivo.
   Se o WebGL ou a Skybase falharem, fica o pôster (foto do quadro final) que já está no fundo do palco. */
(function () {
  const stage = document.getElementById('stage'), msg = document.getElementById('load');
  const SA = window.SA || {click() {}, crumble() {}, reduce: false};
  let dead = false;
  const done = ok => { msg.textContent = ''; if (ok) stage.classList.add('live'); else dead = true; };
  if (!window.THREE || !THREE.GLTFLoader || !THREE.DRACOLoader) return done(false);
  let R;
  try { R = new THREE.WebGLRenderer({antialias: true, alpha: true}); } catch (e) { return done(false); }
  R.setPixelRatio(Math.min(devicePixelRatio, 1.5)); R.outputEncoding = THREE.sRGBEncoding;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 400);
  scene.fog = new THREE.Fog(0xc9dcff, 38, 140);   /* ilhas distantes somem no céu: dá profundidade */
  scene.add(new THREE.HemisphereLight(0xdfeaff, 0x6b5a45, .72));
  /* sol baixo de fim de tarde: sombra de verdade em volta do Steve */
  const sun = new THREE.DirectionalLight(0xffe9c4, 1.05); sun.position.set(5.5 + 22, 34, -1 + 18); sun.target.position.set(5.5, 0, -1); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
  Object.assign(sun.shadow.camera, {left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 90}); sun.shadow.camera.updateProjectionMatrix();
  const TL = new THREE.TextureLoader();
  const pixel = t => { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.encoding = THREE.sRGBEncoding; return t; };

  /* o Steve: caixas com a skin 64x64 (1 bloco = 16 pixels; ele mede 2 blocos, como nos vídeos) */
  const skinTex = {n: pixel(TL.load('assets/skin.png')), s: pixel(TL.load('assets/skin_susto.png'))};
  const skinMat = new THREE.MeshLambertMaterial({map: skinTex.n, alphaTest: .5});
  function skinBox(w, h, d, u, v) {
    const g = new THREE.BoxGeometry(w / 16, h / 16, d / 16), uv = g.attributes.uv;
    [[u + d + w, v + d, d, h], [u, v + d, d, h], [u + d, v, w, d], [u + d + w, v, w, d], [u + d, v + d, w, h], [u + 2 * d + w, v + d, w, h]]
      .forEach(([x, y, fw, fh], f) => {
        const u0 = x / 64, u1 = (x + fw) / 64, v0 = 1 - y / 64, v1 = 1 - (y + fh) / 64;
        [[u0, v0], [u1, v0], [u0, v1], [u1, v1]].forEach(([a, b], i) => uv.setXY(f * 4 + i, a, b));
      });
    const m = new THREE.Mesh(g, skinMat); m.castShadow = true; return m;
  }
  function joint(parent, x, y, mesh, dy) { const j = new THREE.Group(); j.position.set(x / 16, y / 16, 0); mesh.position.y = dy / 16; j.add(mesh); parent.add(j); return j; }
  const steve = new THREE.Group(), body = new THREE.Group(); steve.add(body); body.position.y = 12 / 16;
  joint(body, 0, 6, skinBox(8, 12, 4, 16, 16), 0);
  joint(body, -2, 0, skinBox(4, 12, 4, 0, 16), -6); joint(body, 2, 0, skinBox(4, 12, 4, 16, 48), -6);
  const armR = joint(body, -5, 10, skinBox(4, 12, 4, 40, 16), -4), armL = joint(body, 5, 10, skinBox(4, 12, 4, 32, 48), -4);
  const head = joint(body, 0, 12, skinBox(8, 8, 8, 0, 0), 4);
  const SPOT = new THREE.Vector3(5.5, -1 / 16, -1);   /* no caminho de terra da Skybase */
  steve.position.copy(SPOT); scene.add(steve);

  /* a Skybase */
  const DOUBLE = /wheat|grass|torch|flower|bush|litter|dandelion|poppy|fern|sapling|lantern|chain|bars|pane|rail|ladder|vine|azalea|leaves/;
  const BLEND = /glass|water|ice/;
  let start = 0;
  const draco = new THREE.DRACOLoader(); draco.setDecoderPath('assets/draco/');
  const gl = new THREE.GLTFLoader(); gl.setDRACOLoader(draco);
  gl.load('assets/skybase.json', g => {
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      o.receiveShadow = true;   /* só o Steve projeta sombra: leve no Android fraco */
      for (const m of [].concat(o.material)) {
        if (m.map) pixel(m.map);
        const nm = (m.name || '') + ' ' + (m.map && m.map.name || '');
        m.transparent = BLEND.test(nm); m.alphaTest = m.transparent ? 0 : .5; m.depthWrite = !m.transparent;
        m.side = DOUBLE.test(nm) ? THREE.DoubleSide : THREE.FrontSide; m.roughness = 1; m.metalness = 0;
      }
    });
    scene.add(g.scene); stage.appendChild(R.domElement); done(true); start = performance.now();
  }, e => { if (e.total) msg.textContent = `Carregando a Skybase... ${Math.round(e.loaded / e.total * 100)}%`; },
  () => done(false));

  /* câmera: começa com a base inteira e voa até o Steve; depois gira pouco em volta dele */
  const reduce = SA.reduce;
  let px = 0, py = 0, jump = -1, visible = true;
  const aim = e => { const r = stage.getBoundingClientRect(); px = (e.clientX - r.left) / r.width - .5; py = (e.clientY - r.top) / r.height - .5; };
  stage.addEventListener('pointermove', aim); stage.addEventListener('pointerdown', aim);
  stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') px = py = 0; });
  function poke(x, y) {
    SA.click(); SA.crumble(x, y, 'grass_side');
    if (reduce) return;
    jump = performance.now(); skinMat.map = skinTex.s; setTimeout(() => skinMat.map = skinTex.n, 900);
  }
  stage.addEventListener('click', e => poke(e.clientX, e.clientY));
  stage.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault();
    const r = stage.getBoundingClientRect(); poke(r.left + r.width / 2, r.top + r.height / 2);
  });
  const ease = k => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
  const look = new THREE.Vector3(), far = {r: 62, h: 30, a: .5, t: new THREE.Vector3(0, -2, 0)};
  /* a leste do Steve: a árvore, as estantes e o portal ficam atrás dele; a lã amarela fica fora do quadro */
  const near = {r: 9.5, h: 1.8, a: 1.78, sw: .1, t: new THREE.Vector3(SPOT.x, 1.6, SPOT.z)};
  function size() {
    const w = stage.clientWidth, h = stage.clientHeight; R.setSize(w, h); cam.aspect = w / h;
    near.r = h < 380 ? 8 : w / h > 1.6 ? 8.5 : 9.5;
    near.a = w / h > 1.6 ? 2.15 : 1.78;   /* tela larga: gira mais e a lã amarela fica só no canto */ cam.updateProjectionMatrix();
  }
  size(); addEventListener('resize', size);
  let running = false;   /* um laço só: o observador liga e desliga */
  const kick = () => { if (!running && visible && !dead) { running = true; requestAnimationFrame(frame); } };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; kick(); }).observe(stage);
  function frame(now) {
    if (!visible || dead) { running = false; return; }
    const t = now / 1000, k = reduce ? 1 : start ? ease(Math.min(1, (now - start) / 2200)) : 0;
    const a = (1 - k) * far.a + k * (near.a + Math.sin(t * .25) * near.sw + px * (near.r < 9 ? .15 : .3));
    const r = far.r + (near.r - far.r) * k, h = far.h + (near.h - far.h) * k - k * py * .8;
    look.lerpVectors(far.t, near.t, k);
    cam.position.set(look.x + Math.sin(a) * r, look.y + h, look.z + Math.cos(a) * r); cam.lookAt(look);
    if (!reduce) {
      let lift = 0, spin = 0;
      if (jump > 0) { const q = (now - jump) / 750; if (q < 1) { lift = Math.sin(q * Math.PI) * 1.3; spin = q * Math.PI * 2; } else jump = -1; }
      steve.position.y = SPOT.y + lift; steve.rotation.y = near.a + spin + Math.sin(t * .7) * .2;
      armR.rotation.z = -2.6 - Math.sin(t * 7) * .3; armL.rotation.x = Math.sin(t * 2.2) * .15;
      head.rotation.set(-py * .4, px * .8, Math.sin(t * 3.5) * .08); body.position.y = 12 / 16 + Math.abs(Math.sin(t * 2.2)) * .02;
    } else { armR.rotation.z = -2.6; steve.rotation.y = near.a; }
    R.render(scene, cam);
    if (!reduce) requestAnimationFrame(frame); else running = false;
  }
  kick();
  /* sem animação: redesenha só enquanto a base e as texturas chegam, depois para */
  if (reduce) { const iv = setInterval(() => { if (!dead) R.render(scene, cam); if (dead || (start && performance.now() - start > 3000)) clearInterval(iv); }, 500); }
})();
