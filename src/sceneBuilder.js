import * as THREE from 'three';

function matteMat(color, roughness = 0.88, metalness = 0.04, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness,
    metalness,
    ...extra,
  });
}

/**
 * Heavy Rainstorm / Coastal Squall — Shoreline Riprap Scour & Dewatering Diorama.
 * Features:
 * - Dark storm-slate framing + 3-layer bedrock/clay/sand strata cutaway slab
 * - Solid sloped riverbank prism + concrete storm-culvert outfall + timber wingwall
 * - Geotextile non-woven filter fabric sheet under 84 individual granite riprap boulders (physically dislodge when flow > V_crit!)
 * - Sheet-pile sump pit, orange diesel trash pump + flashing strobe, hoses, silt fence, sediment filter bag on hay bales
 * - Yellow tracked excavator staged on timber crane mats above the bank
 * - Choppy rising storm surge, driving rain streaks, windswept pines, marsh reeds & dynamic brown turbidity plume
 */
export function buildScourDiorama(scene, options = {}) {
  const isMobile = Boolean(options.isMobile);

  scene.background = new THREE.Color('#1B242C');
  scene.fog = new THREE.Fog('#1B242C', 95, 220);

  // Moody coastal storm lighting with crisp cool-blue skylight & dramatic silver-blue rim
  const hemiLight = new THREE.HemisphereLight('#8FAAC2', '#3F3A33', 0.92);
  scene.add(hemiLight);

  const stormKey = new THREE.DirectionalLight('#D8E6F2', 2.05);
  stormKey.position.set(30, 44, 24);
  stormKey.castShadow = true;
  const shadowSize = isMobile ? 1024 : 2048;
  stormKey.shadow.mapSize.set(shadowSize, shadowSize);
  stormKey.shadow.camera.near = 10;
  stormKey.shadow.camera.far = 140;
  const sd = 28;
  stormKey.shadow.camera.left = -sd;
  stormKey.shadow.camera.right = sd;
  stormKey.shadow.camera.top = sd;
  stormKey.shadow.camera.bottom = -sd;
  stormKey.shadow.bias = -0.00045;
  stormKey.shadow.normalBias = 0.04;
  scene.add(stormKey);

  const coolRim = new THREE.DirectionalLight('#7BA2C2', 0.65);
  coolRim.position.set(-28, 18, -22);
  scene.add(coolRim);

  // =========================================================================
  // 1. LAYERED GEOLOGICAL SLAB, SOLID SLOPED BANK & CULVERT OUTFALL
  // =========================================================================
  const SLAB_W = 42;
  const SLAB_D = 32;
  const Y_BANK = 5.4;

  const bedrock = new THREE.Mesh(
    new THREE.BoxGeometry(SLAB_W, 2.6, SLAB_D),
    matteMat('#353C44', 0.96, 0.02)
  );
  bedrock.position.y = -3.6;
  scene.add(bedrock);

  const clayLayer = new THREE.Mesh(
    new THREE.BoxGeometry(SLAB_W, 1.5, SLAB_D),
    matteMat('#6E4E38', 0.94, 0.02)
  );
  clayLayer.position.y = -1.55;
  scene.add(clayLayer);

  const bedSand = new THREE.Mesh(
    new THREE.BoxGeometry(SLAB_W, 0.48, SLAB_D),
    matteMat('#5B5A50', 0.94, 0.02)
  );
  bedSand.position.y = -0.56;
  bedSand.receiveShadow = true;
  scene.add(bedSand);

  // Upper bank plateau (x from -21 to -2)
  const bankSoilMat = matteMat('#7C5B42', 0.94, 0.02);
  const wetGrassMat = matteMat('#496344', 0.92, 0.02);
  const gravelMat = matteMat('#8E9296', 0.92, 0.03);
  const concMat = matteMat('#B8BCB8', 0.88, 0.03);
  const darkMetal = matteMat('#2C333A', 0.62, 0.44);

  const bankPlateau = new THREE.Mesh(new THREE.BoxGeometry(19.0, Y_BANK + 0.8, SLAB_D), bankSoilMat);
  bankPlateau.position.set(-11.5, (Y_BANK - 0.8) / 2, 0);
  bankPlateau.receiveShadow = true;
  scene.add(bankPlateau);

  const bankGrass = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.24, SLAB_D), wetGrassMat);
  bankGrass.position.set(-11.5, Y_BANK + 0.08, 0);
  bankGrass.receiveShadow = true;
  scene.add(bankGrass);

  // Solid sloped riverbank prism (from x = -2.0 down to toe x = +7.8)
  const bankShape = new THREE.Shape();
  bankShape.moveTo(-2.0, -0.8);
  bankShape.lineTo(-2.0, Y_BANK + 0.14);
  bankShape.lineTo(7.8, -0.8);
  bankShape.closePath();
  const slopeGeo = new THREE.ExtrudeGeometry(bankShape, { depth: SLAB_D, bevelEnabled: false });
  slopeGeo.translate(0, 0, -SLAB_D * 0.5);
  const bankSlope = new THREE.Mesh(slopeGeo, bankSoilMat);
  bankSlope.receiveShadow = true;
  scene.add(bankSlope);

  // Non-woven Black Geotextile Filter Fabric blanket draped across the bank slope under the riprap
  const fabricGeo = new THREE.PlaneGeometry(11.3, SLAB_D - 0.5);
  const fabricMat = matteMat('#202428', 0.96, 0.02, { side: THREE.DoubleSide });
  const filterFabricMesh = new THREE.Mesh(fabricGeo, fabricMat);
  filterFabricMesh.position.set(2.95, 2.38, 0);
  filterFabricMesh.rotation.order = 'YXZ';
  filterFabricMesh.rotation.y = Math.PI / 2;
  filterFabricMesh.rotation.x = -Math.atan2(Y_BANK + 0.94, 9.8);
  // Orient properly onto slope via direct vertices for precision
  filterFabricMesh.visible = false;
  scene.add(filterFabricMesh);

  // Exact slope-aligned geotextile sheet built with BufferGeometry (zero rotation error!)
  const fGeo = new THREE.BufferGeometry();
  const fVerts = new Float32Array([
    -1.9, Y_BANK + 0.18, -SLAB_D * 0.48,
    -1.9, Y_BANK + 0.18,  SLAB_D * 0.48,
     7.6, -0.45,          SLAB_D * 0.48,
     7.6, -0.45,         -SLAB_D * 0.48,
  ]);
  fGeo.setAttribute('position', new THREE.BufferAttribute(fVerts, 3));
  fGeo.setIndex([0, 1, 2, 0, 2, 3]);
  fGeo.computeVertexNormals();
  const fabricSheet = new THREE.Mesh(fGeo, matteMat('#1E2329', 0.95, 0.04, { side: THREE.DoubleSide }));
  fabricSheet.receiveShadow = true;
  scene.add(fabricSheet);

  // Concrete Culvert Headwall & Outfall Pipe discharging stormwater into the riprap apron
  const headwall = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.2, 5.2), concMat);
  headwall.position.set(-1.7, 3.1, -6.2);
  headwall.castShadow = true;
  headwall.receiveShadow = true;
  scene.add(headwall);
  const pipeOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.8, 12).rotateZ(Math.PI / 2), matteMat('#9FA5AA', 0.86, 0.06));
  pipeOuter.position.set(-1.1, 2.7, -6.2);
  scene.add(pipeOuter);
  const pipeHole = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 1.88, 12).rotateZ(Math.PI / 2), matteMat('#151A1F', 0.95, 0.05));
  pipeHole.position.set(-1.08, 2.7, -6.2);
  scene.add(pipeHole);

  // Timber Retaining Wingwall on the south side edge
  const timberMat = matteMat('#6E4F37', 0.92, 0.03);
  for (let i = 0; i < 10; i++) {
    const pile = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2 - i * 0.35, 0.45), timberMat);
    pile.position.set(-1.6 + i * 0.55, 1.9 - i * 0.16, 13.8);
    pile.castShadow = true;
    scene.add(pile);
  }

  // =========================================================================
  // 2. 84 INDIVIDUAL GRANITE RIPRAP BOULDERS (PHYSICALLY DISLODGE ON SCOUR!)
  // =========================================================================
  const rockGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const rockMats = [
    matteMat('#7B8288', 0.92, 0.04),
    matteMat('#676E74', 0.92, 0.04),
    matteMat('#8C9194', 0.92, 0.04),
  ];

  const riprapStones = [];
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 14; c++) {
      const t = (r + 0.35) / 6; // 0 = upper slope, 1 = lower toe
      const bx = THREE.MathUtils.lerp(-0.9, 7.1, t) + Math.sin(r * 3.1 + c * 2.2) * 0.28;
      const by = THREE.MathUtils.lerp(Y_BANK - 0.15, -0.25, t) + 0.28;
      const bz = -13.6 + c * 2.08 + Math.cos(r * 2.4 + c * 1.7) * 0.32;
      const mesh = new THREE.Mesh(rockGeo, rockMats[(r + c) % 3]);
      mesh.rotation.set((r * 1.1) % 3, (c * 1.7) % 3, (r + c) % 3);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);

      riprapStones.push({
        mesh,
        baseX: bx,
        baseY: by,
        baseZ: bz,
        row: r,
        col: c,
        seed: Math.abs(Math.sin(r * 12.989 + c * 78.233)),
      });
    }
  }

  // =========================================================================
  // 3. COFFERDAM SUMP PIT, TRASH PUMP, HOSES, SILT FENCE & FILTER BAG
  // =========================================================================
  // Sheet-pile cofferdam sump pit recessed on the bank plateau
  const sheetMat = matteMat('#59626A', 0.72, 0.38);
  const pitWall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.1, 4.4), sheetMat);
  pitWall.position.set(-7.6, Y_BANK + 0.3, 6.2);
  pitWall.castShadow = true;
  scene.add(pitWall);
  const pitWater = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.35, 3.85), matteMat('#6E5A3E', 0.25, 0.2));
  pitWater.position.set(-7.6, Y_BANK + 0.72, 6.2);
  scene.add(pitWater);

  // Orange Diesel Dewatering Trash Pump + Flashing Amber Strobe
  const pumpOrange = matteMat('#E06D24', 0.58, 0.22);
  const pumpGroup = new THREE.Group();
  pumpGroup.position.set(-7.6, Y_BANK + 0.22, 1.8);
  const pBody = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.35, 1.45), pumpOrange);
  pBody.position.y = 0.85;
  pBody.castShadow = true;
  pumpGroup.add(pBody);
  const pSkid = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 1.7), darkMetal);
  pSkid.position.y = 0.12;
  pumpGroup.add(pSkid);
  const strobeMat = new THREE.MeshBasicMaterial({ color: '#FFC832' });
  const strobe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.26, 8), strobeMat);
  strobe.position.set(0.8, 1.66, 0);
  pumpGroup.add(strobe);
  scene.add(pumpGroup);

  // Flexible suction hose (sump -> pump) & discharge hose (pump -> filter bag -> outfall!)
  const hoseMat = matteMat('#2A6F9E', 0.58, 0.16);
  const suctionHose = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.2, 8).rotateX(Math.PI / 2), darkMetal);
  suctionHose.position.set(-7.6, Y_BANK + 0.85, 4.1);
  scene.add(suctionHose);
  const dischargeHose = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 5.2, 8).rotateX(Math.PI / 2), hoseMat);
  dischargeHose.position.set(-7.6, Y_BANK + 0.55, -1.2);
  scene.add(dischargeHose);

  // Dewatering Gravel Pad + Hay Bales + Tan Geotextile Sediment Filter Bag
  const gravelPad = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.24, 5.2), gravelMat);
  gravelPad.position.set(-7.6, Y_BANK + 0.22, -5.8);
  gravelPad.receiveShadow = true;
  scene.add(gravelPad);

  const hayMat = matteMat('#C2A45E', 0.94, 0.02);
  [-10.4, -4.8].forEach((hx) => {
    const bale = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.62, 3.8), hayMat);
    bale.position.set(hx, Y_BANK + 0.62, -5.8);
    bale.castShadow = true;
    scene.add(bale);
  });

  const bagMat = matteMat('#C7B99D', 0.92, 0.02);
  const filterBagMesh = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.95, 3.4), bagMat);
  filterBagMesh.position.set(-7.6, Y_BANK + 0.78, -5.8);
  filterBagMesh.castShadow = true;
  scene.add(filterBagMesh);

  // Muddy burst spill apron under filter bag when overloaded or missing
  const spillMat = new THREE.MeshStandardMaterial({
    color: '#6E4C2E',
    roughness: 0.22,
    metalness: 0.15,
    transparent: true,
    opacity: 0.85,
  });
  const bagSpill = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.08, 4.4), spillMat);
  bagSpill.position.set(-5.2, Y_BANK + 0.34, -5.8);
  bagSpill.visible = false;
  scene.add(bagSpill);

  // Staked black silt fence running along the bank crest
  const fenceCloth = matteMat('#1F2327', 0.96, 0.02, { side: THREE.DoubleSide });
  const siltCloth = new THREE.Mesh(new THREE.PlaneGeometry(SLAB_D - 1.5, 0.95).rotateY(Math.PI / 2), fenceCloth);
  siltCloth.position.set(-2.35, Y_BANK + 0.65, 0);
  scene.add(siltCloth);
  for (let z = -14.5; z <= 14.5; z += 3.6) {
    const stake = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.35, 0.12), timberMat);
    stake.position.set(-2.35, Y_BANK + 0.68, z);
    scene.add(stake);
  }

  // Yellow Tracked Excavator parked on timber mats above the bank
  const excGroup = new THREE.Group();
  excGroup.position.set(-14.8, Y_BANK + 0.24, -1.8);
  excGroup.rotation.y = 0.28;
  const matPad = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.18, 4.2), timberMat);
  matPad.position.y = 0.09;
  excGroup.add(matPad);

  const excYellow = matteMat('#DF9F24', 0.62, 0.2);
  [-1.05, 1.05].forEach((tz) => {
    const trk = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.72, 0.65), darkMetal);
    trk.position.set(0, 0.54, tz);
    trk.castShadow = true;
    excGroup.add(trk);
  });
  const excHouse = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.25, 2.2), excYellow);
  excHouse.position.set(-0.2, 1.48, 0);
  excHouse.castShadow = true;
  excGroup.add(excHouse);
  const excCab = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.45, 1.0), matteMat('#354B60', 0.3, 0.28));
  excCab.position.set(0.75, 2.2, 0.55);
  excGroup.add(excCab);
  const excBoom = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.45, 0.42), excYellow);
  excBoom.position.set(2.4, 2.85, 0);
  excBoom.rotation.z = 0.58;
  excBoom.castShadow = true;
  excGroup.add(excBoom);
  const excStick = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.34, 0.34), excYellow);
  excStick.position.set(4.6, 2.85, 0);
  excStick.rotation.z = -0.85;
  excStick.castShadow = true;
  excGroup.add(excStick);
  const excBucket = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 1.15), darkMetal);
  excBucket.position.set(5.4, 1.65, 0);
  excGroup.add(excBucket);
  scene.add(excGroup);

  // Windswept coastal pines & marsh grass tufts
  const pineMats = [matteMat('#294533', 0.92, 0.02), matteMat('#365740', 0.92, 0.02)];
  const treeCoords = [
    [-18.2, -12.5, 1.05], [-14.2, -11.4, 0.92], [-18.4, -7.2, 0.88],
    [-18.0,  7.4, 1.10],  [-14.6,  10.8, 0.95], [-18.2, 12.6, 0.84],
    [-11.2, 12.5, 0.88],  [-6.8,  12.2, 0.78],
  ];
  const trees = treeCoords.map(([tx, tz, sc], idx) => {
    const tg = new THREE.Group();
    tg.position.set(tx, Y_BANK + 0.18, tz);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * sc, 0.22 * sc, 2.0 * sc, 5), timberMat);
    tr.position.y = 1.0 * sc;
    tr.castShadow = true;
    tg.add(tr);
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.35 * sc, 2.8 * sc, 6), pineMats[idx % 2]);
    c1.position.y = 2.8 * sc;
    c1.castShadow = true;
    tg.add(c1);
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.95 * sc, 2.1 * sc, 6), pineMats[(idx + 1) % 2]);
    c2.position.y = 4.2 * sc;
    c2.castShadow = true;
    tg.add(c2);
    scene.add(tg);
    return { group: tg, phase: idx * 0.9 };
  });

  // =========================================================================
  // 4. CHOPPY RISING STORM WATER, MUDDY TURBIDITY PLUME & DRIVING RAIN STREAKS
  // =========================================================================
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#2A4E61',
    roughness: 0.34,
    metalness: 0.24,
    transparent: true,
    opacity: 0.86,
    flatShading: true,
  });
  const waterMesh = new THREE.Mesh(new THREE.BoxGeometry(26.5, 6.0, SLAB_D - 0.08), waterMat);
  waterMesh.position.set(7.7, -2.5, 0);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // Dynamic muddy brown sediment turbidity plume expanding into the receiving waterway!
  const plumeMat = new THREE.MeshBasicMaterial({
    color: '#7A5432',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const plumePuffs = [];
  for (let i = 0; i < 12; i++) {
    const pm = new THREE.Mesh(new THREE.CircleGeometry(1.8 + (i % 3) * 0.85, 14).rotateX(-Math.PI / 2), plumeMat);
    const px = 4.5 + (i % 4) * 3.8;
    const pz = -6.5 + Math.floor(i / 4) * 4.2 + (i % 2) * 1.4;
    pm.position.set(px, 0.25, pz);
    scene.add(pm);
    plumePuffs.push({ mesh: pm, baseX: px, baseZ: pz, phase: i * 0.8 });
  }

  // Animated driving rain streaks (single LineSegments draw call — super fast 60 FPS!)
  const rainCount = isMobile ? 160 : 320;
  const rainPos = new Float32Array(rainCount * 6);
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * 48;
    const ry = Math.random() * 26;
    const rz = (Math.random() - 0.5) * 36;
    rainPos[i * 6 + 0] = rx;
    rainPos[i * 6 + 1] = ry;
    rainPos[i * 6 + 2] = rz;
    rainPos[i * 6 + 3] = rx - 0.45;
    rainPos[i * 6 + 4] = ry - 1.9;
    rainPos[i * 6 + 5] = rz + 0.15;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: '#B4CBE0', transparent: true, opacity: 0.34 });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  scene.add(rainLines);

  // Projected 3D callout anchors (spaced cleanly left of right-hand controls!)
  const anchors = {
    riprap: new THREE.Vector3(2.8, 3.2, 4.6),
    flow: new THREE.Vector3(10.8, 2.2, 9.6),
    bag: new THREE.Vector3(-7.6, Y_BANK + 2.4, -5.8),
    surge: new THREE.Vector3(10.6, 3.4, -2.5),
  };

  let _lastTime = 0;

  return {
    anchors,
    update(state, evalRes, timeSec) {
      const dt = Math.min(0.05, Math.max(0, timeSec - _lastTime));
      _lastTime = timeSec;

      // 1. Geotextile filter fabric visibility & bank color when piping occurs
      fabricSheet.visible = state.filterFabric;
      bankSoilMat.color.set(evalRes.pipingRisk ? '#5E3D26' : '#7C5B42');

      // 2. Scale & dislodge all 84 granite riprap boulders based on D50 and scourSeverity!
      const stoneScale = THREE.MathUtils.clamp(state.riprapD50In / 18, 0.48, 1.55);
      for (let i = 0; i < riprapStones.length; i++) {
        const st = riprapStones[i];
        st.mesh.scale.setScalar(stoneScale * (0.82 + st.seed * 0.35));

        // Lower rows & center culvert zone dislodge first when flow exceeds V_crit!
        const vuln = THREE.MathUtils.clamp((st.row + 1.5) / 6.0, 0.35, 1.0);
        const disp = evalRes.scourSeverity * vuln * (0.6 + st.seed * 1.1);
        const rollJitter = disp > 0.08 ? Math.sin(timeSec * 3.2 + st.seed * 12) * disp * 0.14 : 0;

        st.mesh.position.set(
          Math.min(19.6, st.baseX + disp * 4.2),
          Math.max(-0.25, st.baseY - disp * 2.2 + rollJitter),
          Math.min(14.8, st.baseZ + disp * 3.4)
        );
        if (disp > 0.1) {
          st.mesh.rotation.x += dt * disp * 1.1;
          st.mesh.rotation.z -= dt * disp * 0.8;
        }
      }

      // 3. Filter bag visibility, swelling & burst spill apron
      filterBagMesh.visible = state.filterBag;
      const swell = state.filterBag ? THREE.MathUtils.clamp(state.pumpRateGpm / 1200, 0.65, 1.48) : 1.0;
      filterBagMesh.scale.set(1.0 + (swell - 1) * 0.18, swell, 1.0 + (swell - 1) * 0.12);
      bagMat.color.set(evalRes.bagStatus === 'fail' ? '#8C6842' : evalRes.bagStatus === 'warn' ? '#B0966C' : '#C7B99D');
      bagSpill.visible = evalRes.bagOverloaded;

      // 4. Flashing amber beacon on the dewatering trash pump
      strobeMat.color.set(Math.sin(timeSec * 9.0) > 0 ? '#FFD43B' : '#705212');

      // 5. Rising choppy storm surge water elevation
      const waterY = -0.2 + state.surgeElFt * 0.56;
      waterMesh.position.y = waterY - 3.0 + Math.sin(timeSec * 2.4) * 0.09;
      waterMat.color.set(evalRes.turbidity > 0.35 ? '#4C5652' : '#2A4E61');

      // 6. Dynamic muddy sediment turbidity plume expanding across the receiving waterway
      plumeMat.opacity = evalRes.turbidity * 0.72;
      for (let i = 0; i < plumePuffs.length; i++) {
        const pf = plumePuffs[i];
        const drift = (timeSec * (0.4 + state.flowVelFps * 0.08) + pf.phase) % 8.0;
        pf.mesh.position.set(
          pf.baseX + Math.sin(timeSec * 0.8 + pf.phase) * 0.8,
          waterY + 0.06 + Math.sin(timeSec * 2.4) * 0.09,
          pf.baseZ + drift - 2.5
        );
        const s = 0.8 + evalRes.turbidity * 1.15;
        pf.mesh.scale.set(s, 1, s * 1.2);
      }

      // 7. Driving coastal rain streaks & windswept pine sway
      const rp = rainGeo.attributes.position.array;
      const fallSpeed = 24 + state.flowVelFps * 0.8;
      for (let i = 0; i < rainCount; i++) {
        const o = i * 6;
        rp[o + 1] -= fallSpeed * dt;
        rp[o + 4] -= fallSpeed * dt;
        rp[o + 0] -= 4.5 * dt;
        rp[o + 3] -= 4.5 * dt;
        if (rp[o + 1] < -1.0) {
          const resetY = 24 + Math.random() * 6;
          const resetX = (Math.random() - 0.4) * 52;
          rp[o + 0] = resetX;
          rp[o + 1] = resetY;
          rp[o + 3] = resetX - 0.45;
          rp[o + 4] = resetY - 1.9;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;

      for (let i = 0; i < trees.length; i++) {
        const tr = trees[i];
        tr.group.rotation.z = -0.06 + Math.sin(timeSec * 2.8 + tr.phase) * 0.045;
      }

      // Keep surge anchor riding the rising water
      anchors.surge.y = Math.max(1.2, waterY + 1.4);
    },
  };
}
