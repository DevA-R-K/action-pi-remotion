/* Faceted concept supercar "VANTA". Units: metres. +X = front, +Y up, Z = width.
   var car = buildSupercar(THREE, {paint:'#b3001b'}); scene.add(car.group); car.setPaint(hex); car.setLights(bool); car.spin(dt) */
(function (root) {
  function buildSupercar(THREE, opts) {
    opts = opts || {};
    var group = new THREE.Group();
    function lerp(a, b, t) { return a + (b - a) * t; }
    function pl(keys) { // piecewise linear
      return function (x) {
        if (x <= keys[0][0]) return keys[0][1];
        for (var i = 1; i < keys.length; i++) if (x <= keys[i][0]) {
          var t = (x - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]); return lerp(keys[i - 1][1], keys[i][1], t);
        }
        return keys[keys.length - 1][1];
      };
    }
    var AF = 1.38, AR = -1.36, WR = 0.36, TRACK = 0.84;

    var W = pl([[-2.25, 0.86], [-2.05, 0.96], [-1.5, 1.0], [-0.9, 0.97], [-0.3, 0.9], [0.4, 0.9], [1.0, 0.95], [1.6, 0.96], [2.05, 0.88], [2.32, 0.66]]);
    var TOP = pl([[-2.25, 0.80], [-2.0, 0.86], [-1.5, 0.90], [-1.0, 0.93], [-0.4, 0.92], [0.4, 0.86], [1.0, 0.76], [1.6, 0.66], [2.05, 0.56], [2.32, 0.44]]);
    var SH = pl([[-2.25, 0.76], [-2.0, 0.84], [-1.5, 0.90], [-1.0, 0.88], [-0.4, 0.80], [0.4, 0.76], [1.0, 0.74], [1.6, 0.68], [2.05, 0.56], [2.32, 0.42]]);
    var MID = pl([[-2.25, 0.50], [-1.0, 0.46], [0.0, 0.44], [1.6, 0.42], [2.32, 0.34]]);
    var BOT = pl([[-2.25, 0.26], [-2.0, 0.17], [2.0, 0.15], [2.32, 0.20]]);
    function arch(x) {
      var best = 0;
      [AF, AR].forEach(function (a) {
        var d = Math.abs(x - a), R = 0.46;
        if (d < R) best = Math.max(best, WR + 0.04 + Math.sqrt(R * R - d * d) * 0.85);
      });
      return best;
    }
    // stations along the length (extra around the arches for a crisp polygonal arch)
    var xs = [-2.25, -2.15, -2.02, -1.92, -1.84, -1.73, -1.6, -1.5, -1.4, -1.36, -1.3, -1.2, -1.1, -1.0, -0.92, -0.85, -0.6, -0.3, 0.0, 0.3, 0.6, 0.85, 0.91, 0.98, 1.1, 1.24, 1.34, 1.38, 1.42, 1.52, 1.66, 1.78, 1.85, 1.95, 2.1, 2.22, 2.32];
    function section(x) {
      var w = W(x), b = BOT(x), a = arch(x), m = MID(x);
      var sh = Math.max(SH(x), a + 0.07);
      var lowOut = a > 0 ? Math.max(b + 0.05, a) : b + 0.06;
      var side = Math.max(m, lowOut + 0.03);
      var half = [
        [0, b], [w * (a > 0 ? 0.55 : 0.84), b], [w * 0.88, lowOut], [w, side], [w * 0.985, lerp(side, sh, 0.55)], [w * 0.94, sh], [w * 0.55, Math.max(TOP(x) - 0.01, sh - 0.05)], [0, TOP(x)]
      ];
      var ring = half.slice();
      for (var i = half.length - 2; i >= 1; i--) ring.push([-half[i][0], half[i][1]]);
      return ring; // closed loop
    }
    function loft(xsArr, secFn, closeEnds) {
      var rings = xsArr.map(function (x) { return secFn(x).map(function (p) { return new THREE.Vector3(x, p[1], p[0]); }); });
      var n = rings[0].length, pos = [];
      function tri(a, b, c) { pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); }
      for (var i = 0; i < rings.length - 1; i++) for (var j = 0; j < n; j++) {
        var a = rings[i][j], b = rings[i][(j + 1) % n], c = rings[i + 1][j], d = rings[i + 1][(j + 1) % n];
        tri(a, c, b); tri(b, c, d);
      }
      if (closeEnds) {
        [[0, true], [rings.length - 1, false]].forEach(function (e) {
          var r = rings[e[0]], ctr = new THREE.Vector3();
          r.forEach(function (p) { ctr.add(p); }); ctr.multiplyScalar(1 / n);
          for (var j = 0; j < n; j++) { if (e[1]) tri(ctr, r[j], r[(j + 1) % n]); else tri(ctr, r[(j + 1) % n], r[j]); }
        });
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return g;
    }

    var paint = new THREE.MeshPhysicalMaterial({ color: opts.paint || '#b3001b', metalness: 0.7, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.03, flatShading: true });
    var canopyMat = new THREE.MeshPhysicalMaterial({ color: '#06080c', metalness: 0.3, roughness: 0.04, clearcoat: 1, flatShading: true });
    var carbon = new THREE.MeshStandardMaterial({ color: '#111216', metalness: 0.4, roughness: 0.45, flatShading: true });
    var gun = new THREE.MeshStandardMaterial({ color: '#2a2d33', metalness: 0.9, roughness: 0.25 });
    var tireM = new THREE.MeshStandardMaterial({ color: '#0d0d0e', roughness: 0.85 });
    var ledW = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#bfefff', emissiveIntensity: 1.5 });
    var ledR = new THREE.MeshStandardMaterial({ color: '#330000', emissive: '#ff1030', emissiveIntensity: 2.5 });
    var red = new THREE.MeshStandardMaterial({ color: '#d4141e', metalness: 0.3, roughness: 0.4 });

    var body = new THREE.Mesh(loft(xs, section, true), paint);
    group.add(body);

    // ---- canopy (faceted dark glass bubble) ----
    var RH = pl([[-1.45, 0.0], [-1.1, 0.13], [-0.7, 0.25], [-0.25, 0.33], [0.15, 0.31], [0.5, 0.17], [0.85, 0.0]]);
    var CW = pl([[-1.45, 0.56], [-0.9, 0.70], [-0.2, 0.74], [0.4, 0.70], [0.85, 0.58]]);
    function canopySec(x) {
      var base = TOP(x) - 0.012, h = RH(x), w = CW(x);
      var half = [[w, base], [w * 0.93, base + h * 0.55], [w * 0.72, base + h * 0.95], [w * 0.3, base + h], [0, base + h + 0.004]];
      var ring = half.slice();
      for (var i = half.length - 2; i >= 0; i--) ring.push([-half[i][0], half[i][1]]);
      ring.push([0, base - 0.02]);
      return ring;
    }
    var cxs = [];
    for (var k = 0; k <= 14; k++) cxs.push(lerp(-1.45, 0.85, k / 14));
    var canopy = new THREE.Mesh(loft(cxs, canopySec, true), canopyMat);
    group.add(canopy);
    // ---- lights ----
    // front: thin LED blade across the nose + angled slits
    var nose = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 1.10), ledW); nose.position.set(2.305, 0.43, 0); group.add(nose);
    [-1, 1].forEach(function (sd) {
      var slit = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.03, 0.02), ledW);
      slit.position.set(2.10, 0.54, sd * 0.70); slit.rotation.y = sd * 0.55; slit.rotation.z = -0.12; group.add(slit);
      var slit2 = slit.clone(); slit2.position.set(2.16, 0.50, sd * 0.63); slit2.scale.set(0.6, 1, 1); group.add(slit2);
    });
    // rear: full width light bar
    var rbar = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 1.55), ledR); rbar.position.set(-2.27, 0.70, 0); rbar.scale.y = 1.4;
    var rpanel = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 1.62), carbon); rpanel.position.set(-2.262, 0.62, 0); group.add(rpanel); group.add(rbar);
    [-1, 1].forEach(function (sd) {
      var c = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.035), ledR); c.position.set(-2.27, 0.64, sd * 0.79); group.add(c);
    });
    // ---- aero & details ----
    // front splitter
    var split = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 1.45), carbon); split.position.set(2.14, 0.14, 0); group.add(split);
    // rear diffuser fins
    for (var f = -2; f <= 2; f++) {
      var fin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.015), carbon); fin.position.set(-2.05, 0.2, f * 0.25); fin.rotation.z = -0.22; group.add(fin);
    }
    var diff = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 1.4), carbon); diff.position.set(-2.05, 0.15, 0); diff.rotation.z = -0.22; group.add(diff);
    // rear wing
    var wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.lineTo(0.34, 0.02); wingShape.lineTo(0.30, 0.05); wingShape.lineTo(0.02, 0.035); wingShape.lineTo(0, 0);
    var wing = new THREE.Mesh(new THREE.ExtrudeGeometry(wingShape, { depth: 1.7, bevelEnabled: false }), carbon);
    wing.position.set(-2.22, 1.07, -0.85); group.add(wing);
    [-1, 1].forEach(function (sd) {
      var post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, 0.02), carbon); post.position.set(-2.05, 0.98, sd * 0.55); post.rotation.z = 0.35; group.add(post);
      // side intake ahead of rear wheel
      var intakeGeo = new THREE.BufferGeometry();
      var zz = sd * 0.975;
      var v = [-0.55, 0.47, zz, -0.98, 0.47, zz - sd * 0.03, -0.92, 0.76, zz - sd * 0.06];
      intakeGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); intakeGeo.computeVertexNormals();
      var intake = new THREE.Mesh(intakeGeo, new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.9, side: THREE.DoubleSide })); group.add(intake);
      // mirror
      var mir = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.12), paint); mir.position.set(0.55, 0.88, sd * 0.88); group.add(mir);
      var arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.12), carbon); arm.position.set(0.55, 0.86, sd * 0.78); group.add(arm);
      // side skirt
      var skirt = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 0.05), carbon); skirt.position.set(0.0, 0.17, sd * 0.80); group.add(skirt);
    });

    // ---- wheels ----
    var wheels = [];
    function makeWheel() {
      var w = new THREE.Group();
      var tire = new THREE.Mesh(new THREE.CylinderGeometry(WR, WR, 0.29, 40, 1, true), tireM); tire.rotation.x = Math.PI / 2; w.add(tire);
      [0.145, -0.145].forEach(function (zz) { var sw = new THREE.Mesh(new THREE.RingGeometry(0.268, WR, 40), new THREE.MeshStandardMaterial({ color: '#141415', roughness: 0.8, side: THREE.DoubleSide })); sw.position.z = zz; w.add(sw); });
      
      var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.27, 40, 1, true), gun); barrel.rotation.x = Math.PI / 2; barrel.material = new THREE.MeshStandardMaterial({ color: '#16171a', metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide }); w.add(barrel);
      var lip = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.012, 8, 40), gun); lip.position.z = 0.14; w.add(lip);
      var disc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 32), new THREE.MeshStandardMaterial({ color: '#555', metalness: 0.9, roughness: 0.35 })); disc.rotation.x = Math.PI / 2; disc.position.z = 0.02; w.add(disc);
      var cal = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.07), red); cal.position.set(0.17, 0.09, 0.05); cal.rotation.z = 0.5; w.add(cal);
      var spokes = new THREE.Group();
      for (var s = 0; s < 5; s++) {
        var a = s / 5 * Math.PI * 2;
        [-0.13, 0.13].forEach(function (off) {
          var sp = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.028, 0.03), gun);
          var ang = a + off * 0.6;
          sp.position.set(Math.cos(ang) * 0.15, Math.sin(ang) * 0.15, 0.125); sp.rotation.z = ang + off; spokes.add(sp);
        });
      }
      var hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.06, 5), gun); hub.rotation.x = Math.PI / 2; hub.position.z = 0.12; spokes.add(hub);
      w.add(spokes); w.userData.spin = spokes;
      return w;
    }
    [[AF, 1], [AF, -1], [AR, 1], [AR, -1]].forEach(function (p) {
      var w = makeWheel(); w.position.set(p[0], WR, p[1] * TRACK); if (p[1] < 0) w.rotation.y = Math.PI;
      group.add(w); wheels.push(w);
    });
    // dark wheel-house inners so arches read as openings
    [AF, AR].forEach(function (a) {
      var inner = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.36, 1.3), new THREE.MeshStandardMaterial({ color: '#030303', roughness: 1 }));
      inner.position.set(a, 0.40, 0); group.add(inner);
    });

    group.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

    var beams = [];
    [-1, 1].forEach(function (sd) {
      var sl = new THREE.SpotLight('#dff6ff', 0, 25, 0.38, 0.6, 1.3);
      sl.position.set(2.2, 0.52, sd * 0.66); sl.target.position.set(8, 0, sd * 1.0);
      group.add(sl); group.add(sl.target); beams.push(sl);
    });

    return {
      group: group, wheels: wheels,
      setPaint: function (hex) { paint.color.set(hex); },
      setLights: function (on) {
        ledW.emissiveIntensity = on ? 5 : 1.5;
        beams.forEach(function (b) { b.intensity = on ? 40 : 0; });
      },
      spin: function (angle) { wheels.forEach(function (w, i) { w.rotation.z = (i % 2 ? 1 : -1) * 0 + (w.rotation.y ? angle : -angle); }); }
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = buildSupercar;
  else root.buildSupercar = buildSupercar;
})(this);
