class TerminalScene3D {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe0f2fe);
    this.scene.fog = new THREE.FogExp2(0xe0f2fe, 0.0022);

    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 480;

    // Sudut pandang sesuai DXF: Daratan di Utara (-Z), Laut & Kapal di Selatan (+Z)
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 1000);
    this.camera.position.set(0, 74, 82);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.target.set(0, 2, 12);

    this.tankLiquids = [];
    this.flowPulses = [];
    this.outFlowPulses = [];
    this.queueShips = [];
    this.mlaArms = [];
    this.mooringLines = [];

    this._initLights();
    this._buildSeaAndLandDXF();
    this._buildRoadNetworkDXF();
    this._buildStorageTanks6DXF();
    this._buildBuildingsDXF();
    this._buildTrestleAndJettyDXF();
    this._buildTankersDXF();

    window.addEventListener("resize", () => this.onResize());
  }

  _initLights() {
    const hemi = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 0.88);
    hemi.position.set(0, 90, 0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.1);
    sun.position.set(45, 95, 55);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    const d = 95;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);
  }

  _createWaterCheckerTexture() {
    // Tekstur grid biru laut dua gradasi seperti pada gambar DXF
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#0284c7";
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = "#0369a1";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillRect(128, 128, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    return tex;
  }

  _buildSeaAndLandDXF() {
    // 1. Laut di sisi Selatan (+Z) dengan pola grid biru DXF
    const seaTex = this._createWaterCheckerTexture();
    const seaGeo = new THREE.PlaneGeometry(340, 260);
    const seaMat = new THREE.MeshStandardMaterial({
      map: seaTex,
      roughness: 0.3,
      metalness: 0.1
    });
    this.seaMesh = new THREE.Mesh(seaGeo, seaMat);
    this.seaMesh.rotation.x = -Math.PI / 2;
    this.seaMesh.position.set(0, 0, 125);
    this.seaMesh.receiveShadow = true;
    this.scene.add(this.seaMesh);

    // 2. Daratan Terminal di sisi Utara (-Z) warna abu-abu beton sesuai DXF
    const landGeo = new THREE.BoxGeometry(220, 2.2, 110);
    const landMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
    const land = new THREE.Mesh(landGeo, landMat);
    land.position.set(0, 0.9, -55);
    land.receiveShadow = true;
    this.scene.add(land);

    // Dinding beton tepi pantai (Seawall) beraksen oranye-putih
    const seawall = new THREE.Mesh(
      new THREE.BoxGeometry(220, 2.6, 1.8),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 })
    );
    seawall.position.set(0, 1.1, -0.5);
    this.scene.add(seawall);
  }

  _buildRoadNetworkDXF() {
    // Jaringan jalan aspal hitam persis seperti layout DXF:
    // - Jalan horizontal tepi laut (z = -4.5)
    // - Jalan horizontal tengah di antara 2 baris tangki (z = -24.5)
    // - 2 Jalan vertikal kiri & kanan area tangki (x = -26 dan x = +26)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });

    const frontRoad = new THREE.Mesh(new THREE.BoxGeometry(150, 0.18, 3.6), roadMat);
    frontRoad.position.set(0, 2.05, -4.5);
    frontRoad.receiveShadow = true;
    this.scene.add(frontRoad);

    const midRoad = new THREE.Mesh(new THREE.BoxGeometry(110, 0.18, 3.2), roadMat);
    midRoad.position.set(0, 2.05, -24.5);
    midRoad.receiveShadow = true;
    this.scene.add(midRoad);

    [-26, 26].forEach((xRoad) => {
      const vRoad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 44), roadMat);
      vRoad.position.set(xRoad, 2.05, -24);
      vRoad.receiveShadow = true;
      this.scene.add(vRoad);
    });
  }

  _buildStorageTanks6DXF() {
    // Bundwall / Tanggul pengaman di sekeliling 6 tangki timbun
    const bundMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const bundBack = new THREE.Mesh(new THREE.BoxGeometry(46, 1.2, 0.7), bundMat);
    bundBack.position.set(0, 2.6, -42);
    this.scene.add(bundBack);

    const bundFront = new THREE.Mesh(new THREE.BoxGeometry(46, 1.2, 0.7), bundMat);
    bundFront.position.set(0, 2.6, -8);
    this.scene.add(bundFront);

    [-23, 23].forEach((bx) => {
      const bundSide = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, 34), bundMat);
      bundSide.position.set(bx, 2.6, -25);
      this.scene.add(bundSide);
    });

    // 6 Unit Tangki Timbun Oranye (Grid 2 baris x 3 kolom sesuai DXF!)
    const tankCoords = [
      // Baris depan (3 tangki)
      [-14.5, -15.5],
      [0, -15.5],
      [14.5, -15.5],
      // Baris belakang (3 tangki)
      [-14.5, -33.5],
      [0, -33.5],
      [14.5, -33.5]
    ];

    const shellMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.38,
      roughness: 0.15
    });

    const ringMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    const liquidMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      roughness: 0.25
    });

    tankCoords.forEach(([x, z]) => {
      const radius = 5.4;
      const height = 11.5;

      // Dinding tangki semi-transparan agar isi CPO oranye terlihat jelas dari atas & samping
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 32), shellMat);
      shell.position.set(x, 2.0 + height / 2, z);
      this.scene.add(shell);

      // Cincin oranye atas & bawah tangki
      [2.1, 2.0 + height].forEach((yRing) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.04, 0.2, 10, 32), ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x, yRing, z);
        this.scene.add(ring);
      });

      // Cairan CPO oranye di dalam tangki
      const liquidGeo = new THREE.CylinderGeometry(radius - 0.18, radius - 0.18, height, 32);
      const liquid = new THREE.Mesh(liquidGeo, liquidMat);
      liquid.position.set(x, 2.0, z);
      this.scene.add(liquid);

      this.tankLiquids.push({ mesh: liquid, maxHeight: height, baseY: 2.0 });
    });

    // Pipa manifold penghubung antar 6 tangki
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5, roughness: 0.3 });
    [-15.5, -33.5].forEach((pz) => {
      const rowHeader = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 32, 12), pipeMat);
      rowHeader.rotation.z = Math.PI / 2;
      rowHeader.position.set(0, 3.2, pz + 6.2);
      this.scene.add(rowHeader);
    });
  }

  _buildBuildingsDXF() {
    // Bangunan pendukung persis posisi & warna pada gambar DXF (62944.jpg):
    // 1. Gedung Biru di kiri atas (Control Room / Kantor)
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
    const greyMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6 });

    const controlBldg = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.2, 6.5), blueMat);
    controlBldg.position.set(-34, 4.1, -31);
    controlBldg.castShadow = true;
    this.scene.add(controlBldg);

    // 2. Rumah Pompa Pemadam Merah di kiri bawah
    const fireHouse = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.5, 5.5), redMat);
    fireHouse.position.set(-34, 4.25, -13);
    fireHouse.castShadow = true;
    this.scene.add(fireHouse);

    // 3. Stasiun Pompa Utama Putih-Biru di depan tangki kiri-tengah
    const pumpHouse = new THREE.Group();
    pumpHouse.position.set(-11, 2.0, -7.2);

    const pBody = new THREE.Mesh(new THREE.BoxGeometry(9.5, 3.4, 3.2), whiteMat);
    pBody.position.y = 1.7;
    pBody.castShadow = true;
    pumpHouse.add(pBody);

    const pRoof = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.45, 3.5), blueMat);
    pRoof.position.y = 3.6;
    pumpHouse.add(pRoof);

    // Lampu Beacon Status Bottleneck di atap Stasiun Pompa
    this.pumpBeacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.8, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x15803d, emissiveIntensity: 0.6 })
    );
    this.pumpBeacon.position.set(0, 4.6, 0);
    pumpHouse.add(this.pumpBeacon);
    this.scene.add(pumpHouse);

    // 4. Unit Utilitas / Separator Biru di depan tangki kanan-tengah
    const utilUnit = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3.0, 3.4), blueMat);
    utilUnit.position.set(12, 3.5, -7.2);
    utilUnit.castShadow = true;
    this.scene.add(utilUnit);

    // 5. Pos Operasional / Truck Bay Abu-Oranye di kanan bawah
    const rightStation = new THREE.Mesh(new THREE.BoxGeometry(7.0, 3.2, 5.0), greyMat);
    rightStation.position.set(34, 3.6, -11);
    rightStation.castShadow = true;
    this.scene.add(rightStation);

    const rightRoof = new THREE.Mesh(
      new THREE.BoxGeometry(7.4, 0.4, 5.4),
      new THREE.MeshStandardMaterial({ color: 0xf97316 })
    );
    rightRoof.position.set(34, 5.4, -11);
    this.scene.add(rightRoof);
  }

  _buildTrestleAndJettyDXF() {
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    const pileMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4 });
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5, roughness: 0.3 });

    // Trestle Bridge memanjang ke Selatan (+Z) dari z = -4 ke z = +34
    const trestle = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.8, 38), deckMat);
    trestle.position.set(0, 2.4, 15);
    trestle.castShadow = true;
    this.scene.add(trestle);

    // Pagar/rel kuning-oranye di kiri-kanan trestle sesuai DXF
    [-2.4, 2.4].forEach((xOff) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.45, 38), yellowMat);
      rail.position.set(xOff, 2.95, 15);
      this.scene.add(rail);
    });

    // Tiang pancang trestle
    for (let z = 2; z <= 32; z += 6) {
      [-2.0, 2.0].forEach((x) => {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 3.0, 10), pileMat);
        pile.position.set(x, 1.0, z);
        this.scene.add(pile);
      });
    }

    // Jetty Head (Platform Dermaga Utama di ujung trestle, z = +36)
    const jettyHead = new THREE.Mesh(new THREE.BoxGeometry(16, 1.1, 7.5), deckMat);
    jettyHead.position.set(0, 2.5, 36.5);
    jettyHead.castShadow = true;
    this.scene.add(jettyHead);

    // Kabin kontrol kecil biru-putih di Jetty Head (terlihat di DXF)
    const jettyCabin = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.4, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x2563eb })
    );
    jettyCabin.position.set(-4.5, 4.2, 35.2);
    this.scene.add(jettyCabin);

    // Sayap Catwalk Kiri & Kanan menuju Mooring Dolphins (persis seperti di 62944.jpg!)
    [-16.5, 16.5].forEach((cx) => {
      const catwalk = new THREE.Mesh(new THREE.BoxGeometry(17, 0.45, 1.6), yellowMat);
      catwalk.position.set(cx, 2.6, 36.5);
      this.scene.add(catwalk);
    });

    // Mooring Dolphins di ujung kiri & kanan (x = -26 & x = +26)
    [-26, 26].forEach((dx) => {
      const dolphin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 3.4), deckMat);
      dolphin.position.set(dx, 2.4, 36.5);
      this.scene.add(dolphin);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.3, 3.6), orangeMat);
      cap.position.set(dx, 3.15, 36.5);
      this.scene.add(cap);
    });

    // 2 Unit Marine Loading Arm (MLA) di sisi depan Jetty Head (z = +39.2)
    [-1.6, 1.6].forEach((mx) => {
      const mlaGroup = new THREE.Group();
      mlaGroup.position.set(mx, 3.0, 39.2);

      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 4.2, 12), pipeMat);
      riser.position.y = 2.1;
      mlaGroup.add(riser);

      const pivot = new THREE.Group();
      pivot.position.set(0, 4.0, 0);

      const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 4.4, 12), orangeMat);
      boom.rotation.x = Math.PI / 2.6;
      boom.position.set(0, -0.5, 1.9);
      pivot.add(boom);

      mlaGroup.add(pivot);
      this.scene.add(mlaGroup);
      this.mlaArms.push(pivot);
    });

    // Pipa Utama CPO dari Jetty Head -> Trestle -> Stasiun Pompa & 6 Tangki
    const mainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 52, 14), pipeMat);
    mainPipe.rotation.x = Math.PI / 2;
    mainPipe.position.set(0, 3.2, 13);
    this.scene.add(mainPipe);

    // Pulsa aliran CPO oranye bergerak sepanjang trestle menuju tangki
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    for (let i = 0; i < 10; i++) {
      const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 10), pulseMat);
      pulse.position.set(0, 3.2, 38 - i * 5.0);
      this.scene.add(pulse);
      this.flowPulses.push(pulse);
    }
  }

  _createDXFTanker(hullHex = 0x22c55e) {
    // Kapal Tanker horizontal (East-West) sesuai gambar DXF 62944.jpg:
    // Lambung tengah hijau/abu-abu, haluan & buritan hitam, dek kuning-oranye
    const ship = new THREE.Group();

    const hullMat = new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.45 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });
    const yellowDeckMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316 });

    // Badan tengah kapal (memanjang sumbu X)
    const centerHull = new THREE.Mesh(new THREE.BoxGeometry(28, 3.0, 7.6), hullMat);
    centerHull.position.y = 1.6;
    centerHull.castShadow = true;
    ship.add(centerHull);

    // Buritan (Stern) warna hitam di sisi kiri (-X)
    const stern = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3.2, 7.8), blackMat);
    stern.position.set(-16.5, 1.7, 0);
    ship.add(stern);

    // Haluan meruncing (Bow) warna hitam di sisi kanan (+X)
    const bowCone = new THREE.Mesh(new THREE.ConeGeometry(5.4, 8.5, 4), blackMat);
    bowCone.rotation.z = -Math.PI / 2;
    bowCone.rotation.x = Math.PI / 4;
    bowCone.scale.set(1.0, 0.48, 1.0);
    bowCone.position.set(18.0, 1.6, 0);
    ship.add(bowCone);

    // Dek kuning-oranye dengan pipa kargo memanjang
    const deck = new THREE.Mesh(new THREE.BoxGeometry(25, 0.25, 6.4), yellowDeckMat);
    deck.position.set(0, 3.15, 0);
    ship.add(deck);

    const deckPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 22, 12), orangeMat);
    deckPipe.rotation.z = Math.PI / 2;
    deckPipe.position.set(0, 3.55, 0);
    ship.add(deckPipe);

    // Manifold koneksi di tengah kapal (sisi utara -Z menghadap Jetty)
    const manifold = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 2.2), orangeMat);
    manifold.position.set(0, 3.6, -2.5);
    ship.add(manifold);

    // Anjungan / Bridge putih di buritan (-X)
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.4, 6.2), whiteMat);
    cabin.position.set(-15.5, 4.8, 0);
    cabin.castShadow = true;
    ship.add(cabin);

    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 2.0, 14), orangeMat);
    funnel.position.set(-16.2, 7.2, 0);
    ship.add(funnel);

    return ship;
  }

  _buildTankersDXF() {
    // 1. Kapal Tanker Utama Hijau-Hitam yang sandar di Jetty (z = +44.5)
    this.activeTanker = this._createDXFTanker(0x22c55e);
    this.activeTanker.position.set(0, 0.3, 44.5);
    this.scene.add(this.activeTanker);

    // Tali tambat dari kapal ke Mooring Dolphins (-26 & +26)
    const lineMat = new THREE.LineBasicMaterial({ color: 0xf8fafc });
    [
      [new THREE.Vector3(-15, 3.2, 41.5), new THREE.Vector3(-26, 3.2, 36.5)],
      [new THREE.Vector3(15, 3.2, 41.5), new THREE.Vector3(26, 3.2, 36.5)]
    ].forEach(([p1, p2]) => {
      const geo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
      const line = new THREE.Line(geo, lineMat);
      this.scene.add(line);
      this.mooringLines.push(line);
    });

    // 2. Kapal Tanker Antrean Abu-Hitam di laut selatan (persis seperti 2 kapal bawah di 62944.jpg)
    const qCoords = [
      [-18, 58, 0.04],
      [20, 62, -0.06],
      [-2, 74, 0.02]
    ];
    qCoords.forEach(([qx, qz, rotY]) => {
      const qShip = this._createDXFTanker(0x94a3b8);
      qShip.position.set(qx, 0.3, qz);
      qShip.rotation.y = rotY;
      qShip.visible = false;
      this.scene.add(qShip);
      this.queueShips.push(qShip);
    });
  }

  setCameraPreset(preset) {
    const presets = {
      overview: { pos: [0, 74, 82], target: [0, 2, 12] },
      top: { pos: [0, 118, 12], target: [0, 0, 12] },
      jetty: { pos: [34, 24, 68], target: [0, 3, 40] },
      tanks: { pos: [42, 36, 12], target: [0, 5, -24] },
      pump: { pos: [-26, 20, 16], target: [-6, 3, -7] }
    };
    const p = presets[preset] || presets.overview;
    this.camera.position.set(...p.pos);
    this.controls.target.set(...p.target);
    this.controls.update();
  }

  updateVisuals(state, dt) {
    const t = performance.now() * 0.001;

    // 1. Update level CPO di 6 tangki timbun
    const ratio = Math.max(0.05, Math.min(1.0, state.tankLevelPct / 100));
    this.tankLiquids.forEach((tk) => {
      const h = tk.maxHeight * ratio;
      tk.mesh.scale.y = ratio;
      tk.mesh.position.y = tk.baseY + h / 2;
    });

    // 2. Animasi siklus kapal tanker hijau-hitam (Berthing -> Unloading -> Departing)
    let shipX = 0;
    let shipZ = 44.5;
    let mlaAngle = 0;

    if (state.shipPhase === "berthing") {
      const p = state.phaseProgress;
      shipX = -38 * (1 - p);
      shipZ = 56 - 11.5 * p;
      mlaAngle = -0.55;
    } else if (state.shipPhase === "unloading") {
      shipX = 0;
      shipZ = 44.5;
      mlaAngle = 0.02 + Math.sin(t * 2) * 0.015;
    } else if (state.shipPhase === "departing") {
      const p = state.phaseProgress;
      shipX = 42 * p;
      shipZ = 44.5 + 12 * p;
      mlaAngle = -0.55;
    }

    this.activeTanker.position.x = shipX;
    this.activeTanker.position.z = shipZ;
    this.activeTanker.position.y = 0.3 + Math.sin(t * 2.2) * 0.12;

    this.mlaArms.forEach((arm) => {
      arm.rotation.x = mlaAngle;
    });

    const isMoored = state.shipPhase === "unloading";
    this.mooringLines.forEach((l) => {
      l.visible = isMoored;
    });

    // 3. Tampilkan kapal antrean abu-hitam sesuai nilai Lq
    const visibleQueue = Math.min(3, Math.round(state.lq));
    this.queueShips.forEach((qShip, idx) => {
      qShip.visible = idx < visibleQueue;
      if (qShip.visible) {
        qShip.position.y = 0.3 + Math.sin(t * 1.9 + idx) * 0.14;
      }
    });

    // 4. Warna Beacon Stasiun Pompa
    if (state.status === "danger") {
      this.pumpBeacon.material.color.setHex(0xef4444);
      this.pumpBeacon.material.emissive.setHex(0xb91c1c);
    } else if (state.status === "warn") {
      this.pumpBeacon.material.color.setHex(0xf59e0b);
      this.pumpBeacon.material.emissive.setHex(0xb45309);
    } else {
      this.pumpBeacon.material.color.setHex(0x16a34a);
      this.pumpBeacon.material.emissive.setHex(0x15803d);
    }

    // 5. Pulsa aliran CPO oranye sepanjang trestle menuju daratan (-Z)
    const isPumping = state.isRunning && state.shipPhase === "unloading";
    const flowSpeed = isPumping ? (state.jettyPumpRate / 500) * 16 : 0;
    this.flowPulses.forEach((p) => {
      p.visible = isPumping;
      p.position.z -= flowSpeed * dt;
      if (p.position.z < -12) p.position.z = 38;
    });

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  onResize() {
    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 480;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }
}
