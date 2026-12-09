/* Cena 3D do topo: a Skybase de verdade (blocos do mundo do clipe, modelos oficiais, comprimida em Draco)
   + o Steve do canal (skin oficial). Cada setor da base é um link: plaquinha flutuante → câmera voa até lá,
   o Steve se teleporta para o lado e abre o balão com "Entrar". Vida: portal, água e fogo animados com as
   texturas oficiais, partículas oficiais (portal, encantamento, fumaça, notas, vaga-lumes, folhas) e galinhas
   montadas com o modelo oficial. Carrega com defer: os botões da página nunca esperam por este arquivo.
   Se o WebGL ou a Skybase falharem, fica o pôster (foto do quadro final) que já está no fundo do palco. */
(function () {
  const stage = document.getElementById('stage'), msg = document.getElementById('load');
  const tagsEl = document.getElementById('tags'), balao = document.getElementById('balao'), btExp = document.getElementById('explorar');
  const SA = window.SA || {click() {}, crumble() {}, reduce: false};
  const LK = window.LINKS || {};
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
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const reduce = SA.reduce;
  let pedir = () => {};   /* pede um quadro novo (no modo sem animação) */

  /* ---------- caixas com UV de skin (Steve 64x64, galinha 64x32) ---------- */
  function caixa(w, h, d, u, v, mat, tw = 64, th = 64) {
    const g = new THREE.BoxGeometry(w / 16, h / 16, d / 16), uv = g.attributes.uv;
    [[u + d + w, v + d, d, h], [u, v + d, d, h], [u + d, v, w, d], [u + d + w, v, w, d], [u + d, v + d, w, h], [u + 2 * d + w, v + d, w, h]]
      .forEach(([x, y, fw, fh], f) => {
        const u0 = x / tw, u1 = (x + fw) / tw, v0 = 1 - y / th, v1 = 1 - (y + fh) / th;
        [[u0, v0], [u1, v0], [u0, v1], [u1, v1]].forEach(([a, b], i) => uv.setXY(f * 4 + i, a, b));
      });
    const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
  }

  /* ---------- o Steve (1 bloco = 16 pixels; ele mede 2 blocos, como nos vídeos) ---------- */
  const skinTex = {n: pixel(TL.load('assets/skin.png')), s: pixel(TL.load('assets/skin_susto.png'))};
  const skinMat = new THREE.MeshLambertMaterial({map: skinTex.n, alphaTest: .5});
  function joint(parent, x, y, mesh, dy) { const j = new THREE.Group(); j.position.set(x / 16, y / 16, 0); mesh.position.y = dy / 16; j.add(mesh); parent.add(j); return j; }
  const steve = new THREE.Group(), body = new THREE.Group(); steve.add(body); body.position.y = 12 / 16;
  joint(body, 0, 6, caixa(8, 12, 4, 16, 16, skinMat), 0);
  const legR = joint(body, -2, 0, caixa(4, 12, 4, 0, 16, skinMat), -6), legL = joint(body, 2, 0, caixa(4, 12, 4, 16, 48, skinMat), -6);
  const armR = joint(body, -5, 10, caixa(4, 12, 4, 40, 16, skinMat), -4), armL = joint(body, 5, 10, caixa(4, 12, 4, 32, 48, skinMat), -4);
  const head = joint(body, 0, 12, caixa(8, 8, 8, 0, 0, skinMat), 4);
  const SPOT = V(5.5, -1 / 16, -1);   /* no caminho de terra da Skybase */
  const stevePos = SPOT.clone(); steve.position.copy(SPOT); scene.add(steve);

  /* ---------- baús: o glTF da Skybase não traz block entities; montados pelo modelo oficial do baú duplo
     (bottom 15x10x14 uv 0,19 · lid 15x5x14 uv 0,0 no pivô y9 z1 · trava 1x4x1), texturas entity/chest/normal_left|right.
     Espaço do bloco do jogo: y para cima, frente em +z; a caixa() é do espaço de entidade (y e z invertidos), daí o giro de π em X. */
  const bauMat = {left: new THREE.MeshLambertMaterial({map: pixel(TL.load('assets/mc/normal_left.png')), alphaTest: .5}),
                  right: new THREE.MeshLambertMaterial({map: pixel(TL.load('assets/mc/normal_right.png')), alphaTest: .5})};
  const YROT = {south: 0, west: 90, north: 180, east: 270};
  function bau(bx, by, bz, facing, tipo) {
    const g = new THREE.Group(), mat = bauMat[tipo], x0 = tipo === 'left' ? 0 : 1, xt = tipo === 'left' ? 0 : 15;
    const bloco = (px, py, pz, ox, oy, oz, w, h, d, u, v) => {
      const m = caixa(w, h, d, u, v, mat); m.rotation.x = Math.PI;
      m.position.set((px + ox + w / 2) / 16 - .5, (py + oy + h / 2) / 16 - .5, (pz + oz + d / 2) / 16 - .5); g.add(m);
    };
    bloco(0, 0, 0, x0, 0, 1, 15, 10, 14, 0, 19);   /* base */
    bloco(0, 9, 1, x0, 0, 0, 15, 5, 14, 0, 0);     /* tampa */
    bloco(0, 8, 0, xt, -1, 15, 1, 4, 1, 0, 0);     /* trava */
    g.rotation.y = -YROT[facing] * Math.PI / 180; g.position.set(bx + .5, by + .5, bz + .5); scene.add(g);
  }
  /* posições reais da Skybase (skybase/blocos.json): dois baús duplos virados para oeste */
  [[23, 0, 4, 'right'], [23, 0, 5, 'left'], [24, 0, 4, 'right'], [24, 0, 5, 'left']].forEach(([x, y, z, t]) => bau(x, y, z, 'west', t));

  /* ---------- galinhas: modelo oficial (ChickenModel) com a textura oficial chicken_temperate ---------- */
  const PEN = [[-10,1],[-7,1],[-6,1],[-8,2],[-7,2],[-6,2],[-9,3],[-8,3],[-7,3],[-6,3],[-10,4],[-9,4],[-8,4],[-7,4],[-6,4],[-12,5],[-11,5],[-10,5],[-9,5],[-8,5],[-7,5],[-6,5],[-12,6],[-11,6],[-10,6],[-9,6],[-7,6],[-6,6],[-5,6],[-4,6],[-11,7],[-10,7],[-9,7],[-8,7],[-7,7],[-6,7],[-5,7],[-4,7],[-3,7],[-10,8],[-9,8],[-8,8],[-7,8],[-6,8],[-5,8],[-4,8],[-3,8],[-9,9],[-8,9],[-7,9],[-6,9],[-5,9],[-4,9],[-3,9],[-2,9],[-7,10],[-6,10],[-5,10],[-4,10],[-3,10],[-2,10],[-1,10],[-6,11],[-5,11],[-4,11],[-3,11],[-2,11],[-3,12]];
  const chickMat = new THREE.MeshLambertMaterial({map: pixel(TL.load('assets/mc/chicken_temperate.png')), alphaTest: .5});
  /* parte do modelo: pivô (px,py,pz) e caixa (ox,oy,oz,w,h,d) no espaço do modelo (y para baixo, frente -z) */
  function parte(pai, pv, ox, oy, oz, w, h, d, u, v) {
    const g = new THREE.Group(); g.position.set(pv[0] / 16, pv[1] / 16, -pv[2] / 16);
    const m = caixa(w, h, d, u, v, chickMat, 64, 32); m.position.set((ox + w / 2) / 16, -(oy + h / 2) / 16, -(oz + d / 2) / 16);
    g.add(m); pai.add(g); return g;
  }
  function galinha() {
    const c = new THREE.Group(), raiz = new THREE.Group(); c.add(raiz); raiz.position.y = 24 / 16;
    const P = (x, y, z) => [x, -y, z];   /* pivô do modelo → grupo raiz (y para cima) */
    const hd = parte(raiz, P(0, 15, -4), -2, -6, -2, 4, 6, 3, 0, 0);
    parte(hd, [0, 0, 0], -2, -4, -4, 4, 2, 2, 14, 0);   /* bico */
    parte(hd, [0, 0, 0], -1, -2, -3, 2, 2, 2, 14, 4);   /* barbela */
    const bd = parte(raiz, P(0, 16, 0), -3, -4, -3, 6, 8, 6, 0, 9); bd.rotation.x = Math.PI / 2;
    const lr = parte(raiz, P(-2, 19, 1), -1, 0, -3, 3, 5, 3, 26, 0), ll = parte(raiz, P(1, 19, 1), -1, 0, -3, 3, 5, 3, 26, 0);
    const wr = parte(raiz, P(-4, 13, 0), 0, 0, -3, 1, 4, 6, 24, 13), wl = parte(raiz, P(4, 13, 0), -1, 0, -3, 1, 4, 6, 24, 13);
    const [x, z] = PEN[(Math.random() * PEN.length) | 0];
    c.position.set(x + .5, 0, z + .5); c.rotation.y = Math.random() * 6.28; scene.add(c);
    return {c, hd, lr, ll, wr, wl, alvo: null, espera: Math.random() * 3, fase: Math.random() * 9, bica: 0};
  }
  const galinhas = [galinha(), galinha(), galinha()];
  function andaGalinha(g, dt, t) {
    let mov = 0;
    if (g.alvo) {
      const dx = g.alvo.x - g.c.position.x, dz = g.alvo.z - g.c.position.z, dist = Math.hypot(dx, dz);
      if (dist < .05) { g.alvo = null; g.espera = 1 + Math.random() * 4; }
      else {
        const passo = Math.min(dist, dt * .9); g.c.position.x += dx / dist * passo; g.c.position.z += dz / dist * passo; mov = 1;
        let da = Math.atan2(dx, dz) - g.c.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); g.c.rotation.y += da * Math.min(1, dt * 8);
      }
    } else if ((g.espera -= dt) <= 0) {
      const cx = Math.floor(g.c.position.x), cz = Math.floor(g.c.position.z);
      const viz = PEN.filter(([x, z]) => Math.abs(x - cx) <= 3 && Math.abs(z - cz) <= 3 && (x !== cx || z !== cz));
      if (viz.length) { const [x, z] = viz[(Math.random() * viz.length) | 0]; g.alvo = V(x + .2 + Math.random() * .6, 0, z + .2 + Math.random() * .6); }
      else g.espera = 2;
      if (Math.random() < .35) g.bica = 1.2;
    }
    const sw = Math.sin(t * 10 + g.fase) * 1.1 * mov; g.lr.rotation.x = sw; g.ll.rotation.x = -sw;
    const asa = mov ? Math.abs(Math.sin(t * 14)) * .25 : 0; g.wr.rotation.z = asa; g.wl.rotation.z = -asa;
    if (g.bica > 0) { g.bica -= dt; g.hd.rotation.x = Math.max(0, Math.sin((1.2 - g.bica) * 9)) * .9; } else g.hd.rotation.x = 0;
  }

  /* ---------- partículas oficiais (sprites) ---------- */
  const texP = n => pixel(TL.load(`assets/mc/${n}.png`));
  const PT = {};
  ['firefly', 'generic_0', 'generic_1', 'generic_2', 'generic_3', 'note', 'big_smoke_0', 'big_smoke_2', 'big_smoke_4', 'pale_oak_0', 'pale_oak_1', 'pale_oak_2',
    'sga_a', 'sga_e', 'sga_k', 'sga_m', 'sga_r', 'sga_t', 'sga_w', 'sga_y'].forEach(n => PT[n] = texP(n));
  const parts = [];
  function sprite(tex, cor, tam, fog = true) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, color: cor, transparent: true, depthWrite: false, fog}));
    s.scale.setScalar(tam); scene.add(s); return s;
  }
  /* cada emissor recicla os seus sprites: nasce → anda → some */
  function emissor(n, cfg) { for (let i = 0; i < n; i++) { const p = {s: sprite(cfg.tex(i), cfg.cor ? cfg.cor(i) : 0xffffff, cfg.tam), cfg, vida: -Math.random() * cfg.dur}; p.s.visible = false; parts.push(p); } }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const GLIFOS = ['sga_a', 'sga_e', 'sga_k', 'sga_m', 'sga_r', 'sga_t', 'sga_w', 'sga_y'];
  /* portal: partículas roxas que giram em volta do portal */
  emissor(14, {tex: i => PT['generic_' + (i % 4)], cor: () => new THREE.Color().setHSL(.76 + Math.random() * .04, .7, .45 + Math.random() * .2), tam: .14, dur: 1.6,
    nasce: p => { p.o = V(rnd(-24.2, -20.8), rnd(-1.5, 2), 1.5 + rnd(-1.2, 1.2)); p.v = V(rnd(-.3, .3), rnd(-.2, .4), rnd(-.3, .3)); },
    anda: (p, k) => p.s.position.copy(p.o).addScaledVector(p.v, k * 1.6)});
  /* encantamento: letras do alfabeto galáctico voando das estantes para a mesa */
  emissor(10, {tex: i => PT[GLIFOS[i % 8]], tam: .16, dur: 2.2,
    nasce: p => { p.o = V(rnd(-27, -22), rnd(-.5, 1.5), rnd(-4, 1)); p.f = V(-26 + .5, .2, -1.5 + rnd(-.5, .5)); },
    anda: (p, k) => { p.s.position.lerpVectors(p.o, p.f, k * k); p.s.position.y += Math.sin(k * Math.PI) * .8; }});
  /* fogueira: fumaça subindo + notas musicais (o setor do Spotify) */
  emissor(6, {tex: i => PT[['big_smoke_0', 'big_smoke_2', 'big_smoke_4'][i % 3]], cor: () => 0xbbbbbb, tam: .6, dur: 4,
    nasce: p => { p.o = V(14.5 + rnd(-.2, .2), .4, 19.5 + rnd(-.2, .2)); }, anda: (p, k) => { p.s.position.set(p.o.x + Math.sin(k * 3) * .2, p.o.y + k * 4, p.o.z); p.s.material.opacity = 1 - k; }});
  emissor(4, {tex: () => PT.note, cor: () => new THREE.Color().setHSL(Math.random(), .9, .55), tam: .32, dur: 2.6,
    nasce: p => { p.o = V(14.5 + rnd(-1, 1), 1, 19.5 + rnd(-1, 1)); }, anda: (p, k) => { p.s.position.set(p.o.x, p.o.y + k * 1.6, p.o.z); p.s.material.opacity = k < .8 ? 1 : (1 - k) * 5; }});
  /* vaga-lumes em volta dos arbustos de vaga-lume */
  emissor(8, {tex: () => PT.firefly, tam: .12, dur: 3,
    nasce: p => { p.o = V(rnd(-14.5, -8.5), rnd(.4, 2), rnd(-5.5, .5)); p.fz = Math.random() * 9; },
    anda: (p, k) => { p.s.position.set(p.o.x + Math.sin(k * 5 + p.fz) * .4, p.o.y + Math.sin(k * 3) * .3, p.o.z + Math.cos(k * 4 + p.fz) * .4); p.s.material.opacity = Math.sin(k * Math.PI); }});
  /* folhas do carvalho-pálido caindo da copa */
  emissor(7, {tex: i => PT['pale_oak_' + (i % 3)], tam: .14, dur: 5,
    nasce: p => { p.o = V(rnd(-17, -9), rnd(5.5, 7), rnd(-9, -2)); p.fz = Math.random() * 9; },
    anda: (p, k) => { p.s.position.set(p.o.x + Math.sin(k * 6 + p.fz) * .5, p.o.y - k * 5.5, p.o.z + k * 1.2); p.s.material.opacity = Math.min(1, (1 - k) * 4); }});
  /* teletransporte do Steve: estouro de partículas do portal na saída e na chegada */
  const poof = [];
  for (let i = 0; i < 16; i++) { const s = sprite(PT['generic_' + (i % 4)], new THREE.Color().setHSL(.78, .7, .55), .16); s.visible = false; poof.push({s, v: V(), t0: -9}); }
  function estoura(pos, now) { poof.forEach(p => { p.s.position.set(pos.x, pos.y + rnd(.2, 1.8), pos.z); p.v.set(rnd(-1.5, 1.5), rnd(-.5, 1.5), rnd(-1.5, 1.5)); p.t0 = now; p.s.visible = true; }); }
  function animaParts(dt, now) {
    for (const p of parts) {
      p.vida += dt;
      if (p.vida < 0) continue;
      if (!p.s.visible) { p.cfg.nasce(p); p.s.visible = true; p.s.material.opacity = 1; }
      const k = p.vida / p.cfg.dur;
      if (k >= 1) { p.vida = -Math.random() * .5; p.s.visible = false; continue; }
      p.cfg.anda(p, k);
    }
    for (const p of poof) { const q = (now - p.t0) / 600; if (q > 1) { p.s.visible = false; continue; } p.s.position.addScaledVector(p.v, dt); p.s.material.opacity = 1 - q; }
  }

  /* ---------- texturas animadas oficiais: portal, água, fogo da fogueira ---------- */
  const anim = [];
  function tira(url, quadros, ms, mat, tinta) {
    const img = new Image();
    img.onload = () => {
      let src = img;
      if (tinta) {   /* a água é cinza no jogo e recebe a cor do bioma (planícies #3F76E4) */
        const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const c = cv.getContext('2d');
        c.drawImage(img, 0, 0); c.globalCompositeOperation = 'multiply'; c.fillStyle = tinta; c.fillRect(0, 0, cv.width, cv.height);
        c.globalCompositeOperation = 'destination-in'; c.drawImage(img, 0, 0); src = cv;
      }
      const t = pixel(new THREE.Texture(src)); t.flipY = false; t.repeat.set(1, 1 / quadros); t.needsUpdate = true;
      mat.map = t; mat.needsUpdate = true; anim.push({t, quadros, ms}); pedir();
    };
    img.src = url;
  }

  /* ---------- a Skybase ---------- */
  const DOUBLE = /wheat|grass|torch|flower|bush|litter|dandelion|poppy|fern|sapling|lantern|chain|bars|pane|rail|ladder|vine|azalea|leaves|portal|fire/;
  const BLEND = /glass|water|ice|portal/;
  let start = 0, base = null;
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
        if (reduce) continue;
        if (/nether_portal/.test(nm)) tira('assets/mc/nether_portal.png', 32, 50, m);
        else if (/campfire_fire/.test(nm)) tira('assets/mc/campfire_fire.png', 8, 100, m);
        else if (/water_still/.test(nm)) tira('assets/mc/water_still.png', 32, 100, m, '#3f76e4');
      }
    });
    base = g.scene; scene.add(base); stage.appendChild(R.domElement); done(true); start = performance.now();
    const h = decodeURIComponent(location.hash.replace('#', ''));   /* link direto para um setor: ...github.io/#jogo */
    if (SET.some(s => s.id === h)) setTimeout(() => escolhe(SET.find(s => s.id === h)), reduce ? 0 : 2300);
    pedir();
  }, e => { if (e.total) msg.textContent = `Carregando a Skybase... ${Math.round(e.loaded / e.total * 100)}%`; },
  () => done(false));

  /* ---------- os setores: cada um é um link ---------- */
  const SET = [
    {id: 'jogo', tag: 'Jogo do Wilson', titulo: 'Portal para o Wilson', txt: 'Atravesse o portal e jogue Wilson, o Cocô Assassino, o meu jogo no Android.', bt: 'Jogar', u: LK.jogo, p: V(-22.5, 2.9, 1.5), a: 0, r: 7.5, h: 1.2},
    {id: 'youtube', tag: 'YouTube', titulo: 'A biblioteca do canal', txt: 'Humor e curiosidades no Minecraft: todos os vídeos estão aqui.', bt: 'Assistir', u: LK.yt, p: V(-24.5, 2.4, -1.5), a: Math.PI / 2, r: 6.5, h: 1.5},
    {id: 'instagram', tag: 'Instagram', titulo: 'A árvore dos bastidores', txt: 'Bastidores e novidades do canal no Instagram.', bt: 'Seguir', u: LK.ig, p: V(-12.5, 9.8, -5.5), foco: V(-12.5, 5.5, -5.5), teto: 3, a: .9, r: 17, h: 1},
    {id: 'tiktok', tag: 'TikTok', titulo: 'A plantação de cortes', txt: 'Cortes e memes fresquinhos do canal, colhidos no TikTok.', bt: 'Seguir', u: LK.tk, p: V(-.5, 1.8, -16.5), a: 0, r: 10, h: 4},
    {id: 'whatsapp', tag: 'WhatsApp', titulo: 'A cama do despertador', txt: 'Canal no WhatsApp: aviso de vídeo novo. O seu número fica escondido.', bt: 'Entrar no canal', u: LK.wa, p: V(-.5, 1.5, -7.5), steve: [.6, -5.6], a: Math.PI / 2, r: 5, h: 2.5},
    {id: 'spotify', tag: 'Spotify', titulo: 'A lareira das músicas', txt: 'As músicas do canal no Spotify.', bt: 'Ouvir', u: LK.sp, p: V(14.5, 1, 19.5), foco: V(16.3, 2.4, 19.3), steve: [17.5, 19.5], a: -.15, r: 6.5, h: .4},
    {id: 'discord', tag: 'Discord', titulo: 'A oficina da galera', txt: 'Entre no servidor do canal no Discord.', bt: 'Entrar', u: LK.dc, p: V(22, 2.6, 3.5), a: -Math.PI / 2 + .9, r: 7, h: 1.8},
    {id: 'parcerias', tag: 'Parcerias', titulo: 'O baú das parcerias', txt: LK.email ? `Marcas e parcerias: ${LK.email}` : 'Marcas e parcerias.', bt: 'Enviar e-mail', u: LK.email ? 'mailto:' + LK.email : '', mail: 1, p: V(24, 1.5, 5), a: -Math.PI / 2, r: 6.5, h: 3.2}
  ].filter(s => s.u && !s.u.startsWith('#'));
  SET.forEach(s => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tag'; b.textContent = s.tag; b.hidden = true;
    b.setAttribute('aria-label', `${s.tag}: ${s.titulo}`);
    b.addEventListener('click', e => { e.stopPropagation(); escolhe(s); });
    tagsEl.appendChild(b); s.el = b;
  });

  /* ---------- câmera: voo inicial até o Steve; depois casa ↔ visão geral ↔ setor ---------- */
  let px = 0, py = 0, jump = -1, visible = true;
  const aim = e => { const r = stage.getBoundingClientRect(); px = (e.clientX - r.left) / r.width - .5; py = (e.clientY - r.top) / r.height - .5; };
  stage.addEventListener('pointermove', aim); stage.addEventListener('pointerdown', aim);
  stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') px = py = 0; });
  const ease = k => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
  const far = {r: 62, h: 30, a: .5, t: V(0, -2, 0)};
  const geral = {r: 50, h: 34, a: .5, t: V(0, -1, 0)};
  /* a leste do Steve: a árvore, as estantes e o portal ficam atrás dele; a lã amarela fica fora do quadro */
  const near = {r: 9.5, h: 1.8, a: 1.78, sw: .1, t: V(SPOT.x, 1.6, SPOT.z)};
  enquadra();
  /* tentativas de lugar para a plaquinha que encostaria em outra: mesma coluna primeiro, depois para os lados */
  const DESVIO = [[0, 0], [0, -28], [0, 28], [0, -56], [0, 56], [55, 0], [-55, 0], [95, 0], [-95, 0], [60, -28], [-60, -28], [60, 28], [-60, 28]];
  let btBox = null;   /* área do botão de explorar, medida só quando muda */
  function size() {
    btBox = null;
    const w = stage.clientWidth, h = stage.clientHeight; R.setSize(w, h); cam.aspect = w / h;
    near.r = h < 380 ? 8 : w / h > 1.6 ? 8.5 : 9.5;
    near.a = w / h > 1.6 ? 2.15 : 1.78;   /* tela larga: gira mais e a lã amarela fica só no canto */
    geral.r = w / h < 1 ? 64 : 50; cam.updateProjectionMatrix(); enquadra(); pedir();
  }
  /* visão geral: procura o ângulo e a distância mais curtos em que TODAS as plaquinhas cabem acima do logo */
  function enquadra() {
    if (!SET.length) return;
    const c = V(); SET.forEach(s => c.add(s.p)); c.divideScalar(SET.length); c.y = -1;
    const tc = cam.clone(), q = V(), W = stage.clientWidth || 375, H = stage.clientHeight || 375; let best = null;
    /* para cada ângulo e inclinação: a menor distância em que tudo cabe; vence quem deixa as plaquinhas mais separadas */
    for (let a = 0; a < 6.28; a += .393) for (const k of [.62, .9, 1.25]) for (let r = 26; r <= 130; r += 2) {
      tc.position.set(c.x + Math.sin(a) * r, c.y + r * k, c.z + Math.cos(a) * r); tc.lookAt(c); tc.updateMatrixWorld();
      const pts = SET.map(s => { q.copy(s.p).project(tc); return [(q.x + 1) / 2, (1 - q.y) / 2, s.tag.length * 8.4 + 20]; });
      if (!pts.every(([x, y]) => x > .08 && x < .92 && y > .3 && y < .72)) continue;
      let bat = 0;
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const dx = Math.abs(pts[i][0] - pts[j][0]) * W, dy = Math.abs(pts[i][1] - pts[j][1]) * H;
        if (dx < (pts[i][2] + pts[j][2]) / 2 && dy < 30) bat++;
      }
      const nota = bat * 1000 + r;
      if (!best || nota < best.nota) best = {nota, r, a, k};
      break;
    }
    if (best) Object.assign(geral, {r: best.r, h: best.r * best.k, a: best.a, t: c});
  }

  let modo = 'casa', sel = null;   /* casa | geral | setor */
  const de = {r: 0, h: 0, a: 0, t: V()}, cur = {r: 0, h: 0, a: 0, t: V()};
  let tw0 = -1, twDur = 1100;
  function alvoVista(t) {
    if (modo === 'setor') return {r: sel.r * (cam.aspect < 1.2 ? 1.75 : 1.15), h: (sel.h + 1.4) * (cam.aspect < 1.2 ? 1.5 : 1), a: sel.a + Math.sin(t * .3) * .05 + px * .1, t: (sel.foco || sel.p).clone().add(V(0, -.6, 0))};
    if (modo === 'geral') return {r: geral.r, h: geral.h - py * 3, a: geral.a + Math.sin(t * .15) * .04 + px * .08, t: geral.t};
    return {r: near.r, h: near.h - py * .8, a: near.a + Math.sin(t * .25) * near.sw + px * (near.r < 9 ? .15 : .3), t: near.t};
  }
  function vai(novo, now) { Object.assign(de, {r: cur.r, h: cur.h, a: cur.a}); de.t.copy(cur.t); modo = novo; tw0 = reduce ? -1 : now; document.body.classList.toggle('modo-setor', novo === 'setor'); pedir(); }
  const giro = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

  /* ---------- escolher um setor / voltar ---------- */
  const ray = new THREE.Raycaster();
  function chao(x, z, teto = 20) {   /* altura do chão naquele ponto (raio de cima para baixo; teto baixo passa por baixo da copa) */
    if (!base) return -1 / 16;
    ray.set(V(x, teto, z), V(0, -1, 0)); const hit = ray.intersectObject(base, true)[0];
    return hit && hit.point.y > -3 ? hit.point.y : null;
  }
  function lugarDoSteve(s) {   /* ao lado do setor, virado para a câmera, em chão firme */
    if (s.steve) { const y = chao(s.steve[0], s.steve[1]); if (y !== null) return V(s.steve[0], y, s.steve[1]); }
    for (const [fr, lado] of [[1.2, 2.2], [1.2, -2.2], [2, 2], [2, -2], [2.2, 1.3], [2.2, -1.3], [3, 0], [3.2, 1.6], [3.2, -1.6]]) {
      const x = s.p.x + Math.sin(s.a) * fr + Math.cos(s.a) * lado, z = s.p.z + Math.cos(s.a) * fr - Math.sin(s.a) * lado;
      const y = chao(x, z, s.teto); if (y !== null && y < s.p.y) return V(x, y, z);
    }
    return SPOT.clone();
  }
  const $ = id => document.getElementById(id);
  function escolhe(s) {
    const now = performance.now(); SA.click();
    sel = s; vai('setor', now); history.replaceState(null, '', '#' + s.id);
    setTimeout(() => teleporta(lugarDoSteve(s)), reduce ? 0 : 450);
    $('bTit').textContent = s.titulo; $('bTxt').textContent = s.txt;
    const a = $('bEntra'); a.href = s.u; a.firstChild.textContent = s.bt;
    if (s.mail) { a.removeAttribute('target'); a.dataset.mail = '1'; } else { a.target = '_blank'; a.rel = 'noopener'; delete a.dataset.mail; }
    const sr = a.querySelector('.sr'); if (sr) sr.hidden = !!s.mail;
    a.dataset.conq = s.tag; a.dataset.ev = 'skybase-entrar-' + s.id;
    SA.ev && SA.ev('skybase-abriu-' + s.id, s.titulo);
    balao.hidden = true; clearTimeout(escolhe.t);
    escolhe.t = setTimeout(() => { balao.hidden = false; a.focus({preventScroll: true}); pedir(); }, reduce ? 0 : 900);
  }
  function teleporta(p) { const now = performance.now(); estoura(stevePos, now); stevePos.copy(p); estoura(stevePos, now); pedir(); }
  function volta() {
    if (modo !== 'setor') return;
    balao.hidden = true; history.replaceState(null, '', location.pathname + location.search);
    const voltaPara = volta.de || 'casa'; vai(voltaPara, performance.now());
    setTimeout(() => teleporta(SPOT.clone()), reduce ? 0 : 350);
  }
  $('bVolta').addEventListener('click', volta);
  addEventListener('keydown', e => { if (e.key === 'Escape') volta(); });
  btExp.addEventListener('click', () => {
    if (modo === 'setor') { volta.de = 'geral'; balao.hidden = true; vai('geral', performance.now()); setTimeout(() => teleporta(SPOT.clone()), 350); }
    else { volta.de = modo === 'geral' ? 'casa' : 'geral'; vai(volta.de, performance.now()); }
    btExp.textContent = modo === 'geral' ? 'Voltar ao Steve' : 'Explorar a Skybase'; if (modo === 'geral' && SA.ev) SA.ev('skybase-explorar'); btBox = null; SA.click();
  });

  /* toque na cena: perto de um setor → abre o setor; no Steve → ele pula */
  function poke(x, y) {
    SA.click(); SA.crumble(x, y, 'grass_side');
    if (reduce) return;
    jump = performance.now(); skinMat.map = skinTex.s; setTimeout(() => skinMat.map = skinTex.n, 900);
  }
  stage.addEventListener('click', e => {
    if (base) {
      const r = stage.getBoundingClientRect();
      ray.setFromCamera({x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1}, cam);
      const hs = ray.intersectObject(steve, true)[0], hb = ray.intersectObject(base, true)[0];
      if (!hs && hb) {
        const s = SET.filter(s => Math.hypot(s.p.x - hb.point.x, s.p.z - hb.point.z) < (s.id === 'instagram' ? 5 : 3.5))
          .sort((a, b) => a.p.distanceTo(hb.point) - b.p.distanceTo(hb.point))[0];
        if (s && s !== sel) { escolhe(s); return; }
      }
    }
    poke(e.clientX, e.clientY);
  });
  stage.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault();
    const r = stage.getBoundingClientRect(); poke(r.left + r.width / 2, r.top + r.height / 2);
  });

  size(); addEventListener('resize', size);
  let running = false, last = 0;   /* um laço só: o observador liga e desliga */
  const kick = () => { if (!running && visible && !dead) { running = true; requestAnimationFrame(frame); } };
  pedir = () => kick();
  new IntersectionObserver(es => { visible = es[0].isIntersecting; kick(); }).observe(stage);
  const pv = V();
  function frame(now) {
    if (!visible || dead) { running = false; return; }
    const t = now / 1000, dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    const voo = reduce ? 1 : start ? ease(Math.min(1, (now - start) / 2200)) : 0;
    const alvo = alvoVista(t);
    if (voo < 1) {   /* voo inicial: da base inteira até o Steve */
      cur.r = far.r + (alvo.r - far.r) * voo; cur.h = far.h + (alvo.h - far.h) * voo; cur.a = giro(far.a, alvo.a, voo); cur.t.lerpVectors(far.t, alvo.t, voo);
    } else if (tw0 >= 0 && !reduce) {
      const k = ease(Math.min(1, (now - tw0) / twDur));
      cur.r = de.r + (alvo.r - de.r) * k; cur.h = de.h + (alvo.h - de.h) * k; cur.a = giro(de.a, alvo.a, k); cur.t.lerpVectors(de.t, alvo.t, k);
      if (k >= 1) tw0 = -1;
    } else { Object.assign(cur, {r: alvo.r, h: alvo.h, a: alvo.a}); cur.t.copy(alvo.t); }
    cam.position.set(cur.t.x + Math.sin(cur.a) * cur.r, cur.t.y + cur.h, cur.t.z + Math.cos(cur.a) * cur.r); cam.lookAt(cur.t);

    /* o Steve: acena para a câmera; pula quando cutucado */
    const olha = Math.atan2(cam.position.x - stevePos.x, cam.position.z - stevePos.z);
    if (!reduce) {
      let lift = 0, spin = 0;
      if (jump > 0) { const q = (now - jump) / 750; if (q < 1) { lift = Math.sin(q * Math.PI) * 1.3; spin = q * Math.PI * 2; } else jump = -1; }
      steve.position.set(stevePos.x, stevePos.y + lift, stevePos.z); steve.rotation.y = olha + spin + Math.sin(t * .7) * .2;
      armR.rotation.z = -2.6 - Math.sin(t * 7) * .3; armL.rotation.x = Math.sin(t * 2.2) * .15;
      head.rotation.set(-py * .4, px * .8, Math.sin(t * 3.5) * .08); body.position.y = 12 / 16 + Math.abs(Math.sin(t * 2.2)) * .02;
      galinhas.forEach(g => andaGalinha(g, dt, t)); animaParts(dt, now);
      for (const a of anim) a.t.offset.y = (Math.floor(now / a.ms) % a.quadros) / a.quadros;
    } else { armR.rotation.z = -2.6; steve.position.copy(stevePos); steve.rotation.y = olha; }

    /* plaquinhas: projetadas na tela; só depois do voo, fora do modo setor */
    const W = stage.clientWidth, H = stage.clientHeight, mostra = voo >= 1 && modo !== 'setor' && tw0 < 0;
    /* as mais perto da câmera têm prioridade; plaquinha que encostaria em outra (ou no botão de explorar) some */
    if (!btExp.hidden && !btBox) btBox = [0, 0, btExp.offsetLeft + btExp.offsetWidth + 6, btExp.offsetTop + btExp.offsetHeight + 4];
    const ocup = btExp.hidden || !btBox ? [] : [btBox];
    for (const s of SET) { pv.copy(s.p).project(cam); s.sx = (pv.x + 1) / 2 * W; s.sy = (1 - pv.y) / 2 * H; s.sz = pv.z; }
    for (const s of [...SET].sort((p, q) => p.sz - q.sz)) {
      const w2 = (s.w || (s.tag.length * 8.4 + 14)) / 2 + 3, x = Math.min(Math.max(s.sx, w2 + 2), W - w2 - 2), y = s.sy;
      /* se encostar em outra, tenta subir ou descer uma linha antes de desistir */
      let ok = mostra && s.sz < 1 && s.sx > 8 && s.sx < W - 8 && y > 16 && y < H - 70, cx = null, yy = y, xx = x;
      if (ok) {
        ok = false;
        for (const [dx, dy] of DESVIO) {
          xx = Math.min(Math.max(x + dx, w2 + 2), W - w2 - 2); yy = y + dy; cx = [xx - w2, yy - 30, xx + w2, yy + 2];
          if (yy > 30 && yy < H - 60 && !ocup.some(o => cx[0] < o[2] && cx[2] > o[0] && cx[1] < o[3] && cx[3] > o[1])) { ok = true; break; }
        }
      }
      s.el.hidden = !ok;
      if (ok) {
        ocup.push(cx); if (!s.w) s.w = s.el.offsetWidth;
        s.el.style.transform = `translate(${xx.toFixed(1)}px,${(yy + (reduce ? 0 : Math.sin(t * 2 + s.p.x) * 2)).toFixed(1)}px) translate(-50%,-100%)`;
      }
    }
    btExp.hidden = voo < 1 || modo === 'setor';
    R.render(scene, cam);
    if (!reduce || tw0 >= 0) requestAnimationFrame(frame); else running = false;
  }
  kick();
  /* sem animação: redesenha só enquanto a base e as texturas chegam, depois para */
  if (reduce) { const iv = setInterval(() => { if (!dead) pedir(); if (dead || (start && performance.now() - start > 3000)) clearInterval(iv); }, 500); }
})();
