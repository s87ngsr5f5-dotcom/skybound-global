'use strict';
// Walkable International Airport Terminal Interior Hall for SKYBOUND GLOBAL.
// Places a detailed, accessible concourse beside the active airport apron so players
// in Walk Mode can step inside check-in halls, FIDS boards, duty-free, and boarding gates.
window.SkyboundAirportInterior = (() => {
  let group = null;
  let currentCode = null;
  let entryPoint = { x: 0, y: 0, z: 0, heading: 0 };
  let interiorBounds = null;

  function makeFidsTexture(airportCode, airportName) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#07111e';
    g.fillRect(0, 0, 1024, 512);
    g.fillStyle = '#0d2542';
    g.fillRect(0, 0, 1024, 74);
    g.fillStyle = '#ffd54f';
    g.font = 'bold 34px system-ui, sans-serif';
    g.fillText(`✈ DEPARTURES  出發航班  ·  ${airportCode} ${airportName || ''}`, 28, 48);
    g.fillStyle = '#6ec6ff';
    g.font = 'bold 20px monospace';
    g.fillText('TIME     FLIGHT    DESTINATION              GATE    STATUS', 28, 108);
    g.fillStyle = 'rgba(110,198,255,0.3)';
    g.fillRect(24, 118, 976, 2);

    const rows = [
      ['08:25', 'CI 004', 'SAN FRANCISCO  舊金山', 'A1', 'BOARDING 登機中', '#4cff8f'],
      ['08:50', 'BR 198', 'TOKYO HANEDA   東京羽田', 'A2', 'FINAL CALL 最後召集', '#ffb74d'],
      ['09:15', 'JX 800', 'TOKYO NARITA   東京成田', 'A3', 'ON TIME 準時', '#6ec6ff'],
      ['09:40', 'CX 495', 'HONG KONG      香港', 'B1', 'ON TIME 準時', '#6ec6ff'],
      ['10:05', 'SQ 877', 'SINGAPORE      新加坡', 'B2', 'CHECK-IN 報到中', '#b3e5fc'],
      ['10:35', 'LH 729', 'FRANKFURT      法蘭克福', 'C1', 'ON TIME 準時', '#6ec6ff'],
      ['11:10', 'AF 557', 'PARIS CDG      巴黎戴高樂', 'C2', 'ON TIME 準時', '#6ec6ff'],
      ['11:45', 'EK 367', 'DUBAI          杜拜', 'D1', 'ON TIME 準時', '#6ec6ff'],
    ];
    g.font = 'bold 24px monospace';
    rows.forEach((r, i) => {
      const y = 158 + i * 43;
      if (i % 2 === 0) {
        g.fillStyle = 'rgba(255,255,255,0.04)';
        g.fillRect(24, y - 28, 976, 38);
      }
      g.fillStyle = '#e8f4ff';
      g.fillText(r[0], 28, y);
      g.fillStyle = '#ffd54f';
      g.fillText(r[1], 145, y);
      g.fillStyle = '#ffffff';
      g.fillText(r[2], 275, y);
      g.fillStyle = '#80d8ff';
      g.fillText(r[3], 640, y);
      g.fillStyle = r[5];
      g.fillText(r[4], 735, y);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  function makeFloorTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#dde3e8';
    g.fillRect(0, 0, 512, 512);
    // Subtle granite terrazzo tiles
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        g.fillStyle = ((x + y) / 64) % 2 === 0 ? '#e2e7ec' : '#d8dfe5';
        g.fillRect(x + 1, y + 1, 62, 62);
      }
    }
    for (let i = 0; i < 650; i++) {
      g.fillStyle = i % 3 === 0 ? 'rgba(90,104,118,0.16)' : 'rgba(255,255,255,0.22)';
      g.fillRect((i * 73) % 512, (i * 137) % 512, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 8);
    tex.anisotropy = 4;
    return tex;
  }

  function makeSignTexture(text, bg = '#0f2847', fg = '#ffd54f') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = fg;
    g.lineWidth = 4;
    g.strokeRect(4, 4, 504, 120);
    g.fillStyle = fg;
    g.font = 'bold 42px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  function buildInteriorHall(airport, groundY) {
    const root = new THREE.Group();
    root.name = 'AirportTerminalInterior_' + airport.code;

    const W = 72; // concourse length (X)
    const D = 32; // concourse depth (Z)
    const H = 11.5; // soaring glass ceiling height

    // Materials
    const floorMat = new THREE.MeshStandardMaterial({
      map: makeFloorTexture(),
      roughness: 0.28,
      metalness: 0.08,
    });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.55, metalness: 0.05 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.35, metalness: 0.72 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c6e44, roughness: 0.62, metalness: 0.05 });
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.22, metalness: 0.1 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xaad8f5,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.30,
      side: THREE.DoubleSide,
    });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.75, metalness: 0.08 });
    const yellowStripMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, roughness: 0.5 });
    const ledMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 1.4 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x222933, roughness: 0.4, metalness: 0.65 });
    const plantLeafMat = new THREE.MeshStandardMaterial({ color: 0x2f7d3c, roughness: 0.65 });
    const accentBlueMat = new THREE.MeshStandardMaterial({ color: 0x0f4c81, roughness: 0.4, metalness: 0.2 });

    const addBox = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      root.add(m);
      return m;
    };

    // 1. Concourse terrazzo floor + tactile guidance strips
    addBox(W, 0.3, D, 0, 0.15, 0, floorMat);
    addBox(W - 8, 0.03, 0.45, 0, 0.31, -3.5, yellowStripMat);
    addBox(W - 8, 0.03, 0.45, 0, 0.31, 6.0, yellowStripMat);

    // 2. Curved/trussed ceiling with skylights & LED strips
    addBox(W + 1, 0.45, D + 1, 0, H, 0, wallMat);
    for (let x = -W / 2 + 4; x <= W / 2 - 4; x += 9) {
      // Steel roof truss beam
      addBox(0.55, 0.85, D, x, H - 0.55, 0, steelMat);
      // Interior structural columns along front & back
      addBox(0.65, H, 0.65, x, H / 2, -D / 2 + 0.8, steelMat);
      addBox(0.65, H, 0.65, x, H / 2, D / 2 - 0.8, steelMat);
      // Warm LED ceiling strip
      addBox(0.28, 0.08, D - 4, x + 4.5, H - 0.26, 0, ledMat);
    }

    // 3. Floor-to-ceiling panoramic glass curtain wall facing the apron (+Z)
    // Leave wide sliding door opening at x in [-4, 4] so players can walk right in/out!
    addBox(W / 2 - 4, H, 0.18, -(W / 4 + 2), H / 2, D / 2, glassMat);
    addBox(W / 2 - 4, H, 0.18, (W / 4 + 2), H / 2, D / 2, glassMat);
    addBox(8, H - 3.6, 0.18, 0, 3.6 + (H - 3.6) / 2, D / 2, glassMat);
    // Sliding glass door header sign
    const entrySign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.6, 1.4),
      new THREE.MeshBasicMaterial({ map: makeSignTexture(`TERMINAL ${airport.code} · 航廈大廳入口`, '#0b223d', '#ffd54f') })
    );
    entrySign.position.set(0, 4.4, D / 2 + 0.15);
    root.add(entrySign);

    // Back wall (-Z) with check-in backdrop & side walls
    addBox(W, H, 0.4, 0, H / 2, -D / 2, wallMat);
    addBox(0.4, H, D, -W / 2, H / 2, 0, wallMat);
    addBox(0.4, H, D, W / 2, H / 2, 0, wallMat);
    // Wood acoustic wall slats on back wall
    addBox(W - 4, 5.2, 0.15, 0, 6.2, -D / 2 + 0.28, woodMat);

    // 4. Giant Illuminated FIDS Flight Information Display Board (center back wall)
    const fidsMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 5.6),
      new THREE.MeshBasicMaterial({ map: makeFidsTexture(airport.code, airport.name) })
    );
    fidsMesh.position.set(0, 6.2, -D / 2 + 0.42);
    root.add(fidsMesh);
    addBox(12.0, 6.1, 0.18, 0, 6.2, -D / 2 + 0.30, darkMetalMat);

    // 5. Check-in Counters (報到櫃檯 6 座: 3 left, 3 right)
    const counterLabels = ['CI 中華航空', 'BR 長榮航空', 'JX 星宇航空', 'SKYBOUND', 'SQ 新加坡航空', 'JL 日本航空'];
    [-24, -15, -6, 6, 15, 24].forEach((cx, idx) => {
      // Counter desk
      addBox(5.6, 1.12, 1.35, cx, 0.86, -10.5, marbleMat);
      addBox(5.6, 0.22, 1.45, cx, 1.44, -10.5, woodMat);
      // Luggage scale & conveyor behind desk
      addBox(1.5, 0.22, 1.8, cx - 1.8, 0.41, -12.0, darkMetalMat);
      addBox(1.5, 0.22, 1.8, cx + 1.8, 0.41, -12.0, darkMetalMat);
      // Monitor screens on desk
      addBox(0.6, 0.42, 0.08, cx - 1.2, 1.72, -10.4, darkMetalMat);
      addBox(0.6, 0.42, 0.08, cx + 1.2, 1.72, -10.4, darkMetalMat);
      // Overhead airline sign
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(4.8, 1.05),
        new THREE.MeshBasicMaterial({ map: makeSignTexture(counterLabels[idx], '#0e2d52', '#ffffff') })
      );
      sign.position.set(cx, 3.65, -10.4);
      root.add(sign);
      // Stanchion queue posts in front
      for (let sx = -2.2; sx <= 2.2; sx += 2.2) {
        addBox(0.08, 0.95, 0.08, cx + sx, 0.78, -7.8, steelMat);
      }
      addBox(4.4, 0.06, 0.04, cx, 1.15, -7.8, accentBlueMat);
    });

    // 6. Boarding Gate Lounge Seating (候機室座椅群)
    [-22, -11, 11, 22].forEach((gx) => {
      for (const rz of [2.5, 5.2, 9.5]) {
        // 4-seat row bench
        addBox(5.2, 0.14, 0.68, gx, 0.78, rz, seatMat); // seat cushion
        addBox(5.2, 0.58, 0.12, gx, 1.10, rz - 0.30, seatMat); // backrest
        addBox(4.8, 0.12, 0.12, gx, 0.56, rz, steelMat); // steel beam
        addBox(0.14, 0.46, 0.58, gx - 2.2, 0.52, rz, steelMat); // left leg
        addBox(0.14, 0.46, 0.58, gx + 2.2, 0.52, rz, steelMat); // right leg
      }
    });

    // 7. Boarding Gate Counter & Portal (登機門 GATE A1 / A2)
    [-26, 26].forEach((gx, idx) => {
      addBox(4.4, 1.1, 1.1, gx, 0.85, 12.2, marbleMat);
      const gateSign = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 1.1),
        new THREE.MeshBasicMaterial({ map: makeSignTexture(`GATE A${idx + 1} · 登機門`, '#102a43', '#4cff8f') })
      );
      gateSign.position.set(gx, 3.5, 12.2);
      gateSign.rotation.y = Math.PI;
      root.add(gateSign);
    });

    // 8. Duty-Free Boutique & Airport Café (免稅店與候機咖啡吧)
    // Left side Duty-Free
    addBox(9.0, 3.4, 4.2, -31.0, 2.0, 1.5, marbleMat);
    const dfSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.3),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('DUTY FREE · 昇恆昌免稅店', '#2c1a0e', '#ffd54f') })
    );
    dfSign.position.set(-28.8, 4.3, 1.5);
    dfSign.rotation.y = Math.PI / 2;
    root.add(dfSign);
    // Right side Café
    addBox(9.0, 1.15, 3.6, 31.0, 0.88, 1.5, woodMat);
    const cafeSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.3),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('SKY CAFÉ · 機場咖啡廳', '#1b3a2b', '#f5e6cc') })
    );
    cafeSign.position.set(28.8, 4.3, 1.5);
    cafeSign.rotation.y = -Math.PI / 2;
    root.add(cafeSign);

    // 9. Indoor Planter Boxes with neat trimmed palms (compact so FIDS board stays 100% unobstructed)
    [-14, 14, -22, 22].forEach((px) => {
      addBox(1.1, 0.72, 1.1, px, 0.66, -1.0, marbleMat);
      const foliage = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.35, 7), plantLeafMat);
      foliage.position.set(px, 1.68, -1.0);
      root.add(foliage);
    });

    // 10. Subtle interior lighting (single point light for realistic indoor warmth)
    const hallLight = new THREE.PointLight(0xfff5e4, 1.15, 75, 1.5);
    hallLight.position.set(0, H - 1.6, 0);
    root.add(hallLight);

    // Position the walkable terminal interior right next to the apron parking spot
    const spot = (typeof parkingPoint === 'function') ? parkingPoint(airport) : { x: airport.x + 120, z: airport.z + 80 };
    const heading = airport.axis || 0;
    const rightX = Math.cos(heading), rightZ = Math.sin(heading);
    const side = airport.apron || 1;
    // Offset 58 m toward the terminal side of the parking spot
    const tx = spot.x + rightX * side * 58;
    const tz = spot.z + rightZ * side * 58;
    const rotY = Math.atan2(-rightX * side, -rightZ * side);
    const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
    // Sample all 5 hall footprint corners + airport elevation so sloped terrain NEVER pokes through the concourse floor
    const sampleY = (wx, wz) => (typeof groundY === 'function') ? (groundY(wx, wz) || 0) : (airport.elevation || 0);
    let maxGroundY = Math.max(airport.elevation || 0, sampleY(tx, tz));
    for (const [lx, lz] of [[-W * 0.5, -D * 0.5], [W * 0.5, -D * 0.5], [-W * 0.5, D * 0.5], [W * 0.5, D * 0.5]]) {
      const wx = tx + lx * cosR + lz * sinR;
      const wz = tz - lx * sinR + lz * cosR;
      const gy = sampleY(wx, wz);
      if (Number.isFinite(gy) && gy > maxGroundY) maxGroundY = gy;
    }
    const baseY = maxGroundY + 0.15;
    // Solid foundation plinth beneath the concourse floor so the hall sits flush on any sloped embankment
    addBox(W + 1.2, 8.0, D + 1.2, 0, -4.0, 0, darkMetalMat);

    root.position.set(tx, baseY, tz);
    root.rotation.y = rotY;

    // Compute world-space entry point inside the main concourse looking straight at the FIDS departures board (-Z local)
    const localEntry = new THREE.Vector3(0, 0.32, 7.5);
    root.updateMatrixWorld(true);
    const worldEntry = localEntry.applyMatrix4(root.matrixWorld);
    entryPoint = {
      x: worldEntry.x,
      y: baseY + 0.32,
      z: worldEntry.z,
      heading: rotY,
      airportCode: airport.code,
    };
    interiorBounds = { cx: tx, cz: tz, halfW: W / 2, halfD: D / 2, floorY: baseY + 0.32 };

    return root;
  }

  function ensureForAirport(scene, airport, groundY, forceRebuild = false) {
    if (!scene || !airport || airport.carrier) return null;
    if (!forceRebuild && currentCode === airport.code && group) return entryPoint;
    if (group && group.parent) {
      group.parent.remove(group);
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose?.();
      });
    }
    group = buildInteriorHall(airport, groundY);
    scene.add(group);
    currentCode = airport.code;
    return entryPoint;
  }

  function getEntryPoint() {
    return entryPoint;
  }

  function isInside(x, z, margin = 0) {
    if (!interiorBounds) return false;
    return Math.hypot(x - interiorBounds.cx, z - interiorBounds.cz) < Math.max(interiorBounds.halfW, interiorBounds.halfD) + 2 + margin;
  }

  function getFloorY(x, z) {
    return isInside(x, z) ? interiorBounds.floorY : null;
  }

  return { ensureForAirport, getEntryPoint, isInside, getFloorY };
})();
