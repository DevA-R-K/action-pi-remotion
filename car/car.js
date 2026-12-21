/* 1950s Italian fastback GT coupe, procedural. Units: metres. +X = front, +Y = up, Z = width.
   Usage: var car = buildCoupe(THREE, {paint:'#5a0f17'}); scene.add(car.group); car.setPaint('#..'); car.setLights(true) */
(function (root) {
  function buildCoupe(THREE, opts) {
    opts = opts || {};
    var group = new THREE.Group();

    // ---------------- helpers ----------------
    function lerp(a, b, t) { return a + (b - a) * t; }
    function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
    // piecewise smooth curve through [x,y] keys (monotone x)
    function curve(keys) {
      return function (x) {
        if (x <= keys[0][0]) return keys[0][1];
        for (var i = 1; i < keys.length; i++) {
          if (x <= keys[i][0]) {
            var t = (x - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
            // Catmull-Rom style tangents
            var p0 = keys[Math.max(0, i - 2)][1], p1 = keys[i - 1][1], p2 = keys[i][1], p3 = keys[Math.min(keys.length - 1, i + 1)][1];
            var t2 = t * t, t3 = t2 * t;
            return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
          }
        }
        return keys[keys.length - 1][1];
      };
    }

    var AXLE_F = 1.28, AXLE_R = -1.30, WR = 0.33, TRACK = 0.66;
    var X0 = -2.18, X1 = 2.24; // body extents

    // half width at beltline
    var Wf = curve([[-2.18, 0.50], [-2.05, 0.70], [-1.75, 0.80], [-1.30, 0.835], [-0.6, 0.80], [0.2, 0.79], [0.9, 0.80], [1.30, 0.81], [1.75, 0.79], [2.0, 0.74], [2.14, 0.64], [2.24, 0.48]]);
    // body top (deck/hood/shoulder) at centreline
    var Tf = curve([[-2.18, 0.66], [-2.0, 0.76], [-1.6, 0.86], [-1.2, 0.90], [-0.4, 0.90], [0.45, 0.91], [1.0, 0.86], [1.6, 0.78], [2.0, 0.69], [2.24, 0.56]]);
    // body bottom
    var Bf = curve([[-2.18, 0.36], [-1.9, 0.24], [-1.5, 0.20], [1.6, 0.20], [2.0, 0.24], [2.24, 0.30]]);
    // fender crown height above centre (front fenders rise above bonnet)
    var Ff = curve([[-2.2, 0.02], [-1.7, 0.05], [-1.3, 0.06], [-0.8, 0.02], [0.4, 0.0], [0.9, 0.05], [1.3, 0.085], [1.8, 0.09], [2.05, 0.06], [2.22, 0.0]]);

    // arch: lift bottom near axles on the outer part
    function archLift(x) {
      var best = 0;
      [AXLE_F, AXLE_R].forEach(function (ax) {
        var d = Math.abs(x - ax), R = 0.43;
        if (d < R) best = Math.max(best, WR + Math.sqrt(R * R - d * d) - 0.20);
      });
      return best;
    }

    // ---------------- body loft ----------------
    var NX = 150, NA = 96;
    var pos = [], idx = [];
    function section(x, a) {
      // a: 0..2PI, 0 = outer side (z+), PI/2 = top, PI = other side, 3PI/2 = bottom
      var W = Wf(x), T = Tf(x), B = Bf(x);
      var endT = Math.min(1, (x - X0) / 0.10, (X1 - x) / 0.08);
      var c = Math.cos(a), s = Math.sin(a);
      var n = 2.6; // superellipse exponent: squarish yet soft
      var zc = Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
      var ys = Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
      var beltY = lerp(B, T, 0.52);
      var z = W * zc;
      var y;
      if (s >= 0) {
        // upper: from beltline up to top; add fender crowns and bonnet valley
        var u = Math.abs(zc); // 0 centre .. 1 side
        var crown = Ff(x) * Math.exp(-Math.pow((u - 0.70) / 0.22, 2));
        var valley = (x > 0.5 ? -0.012 * smooth((x - 0.5) / 0.4) : 0) * Math.exp(-Math.pow(u / 0.35, 2));
        y = beltY + (T - beltY) * ys + (crown + valley) * ys;
        // tumble inward above belt
        z *= 1 - 0.10 * ys * ys;
      } else {
        // lower: tuck under
        y = beltY + (beltY - B) * ys;
        z *= 1 - 0.12 * ys * ys;
        // wheel arches cut the outer lower body
        var lift = archLift(x);
        if (lift > 0) {
          var u2 = Math.abs(zc);
          var k = smooth((u2 - 0.55) / 0.3);
          y = Math.max(y, lerp(y, Math.min(B + lift, beltY - 0.02), k));
        }
      }
      if (endT < 1) {
        var e = Math.sqrt(Math.max(0, endT));
        z *= e;
        y = lerp(beltY, y, Math.max(0.15, e));
      }
      return [x, y, z];
    }
    for (var i = 0; i <= NX; i++) {
      var t = i / NX;
      var x = lerp(X0, X1, 0.5 - 0.5 * Math.cos(t * Math.PI)); // denser at ends
      for (var j = 0; j < NA; j++) {
        var p = section(x, (j / NA) * Math.PI * 2);
        pos.push(p[0], p[1], p[2]);
      }
    }
    for (i = 0; i < NX; i++) for (var j2 = 0; j2 < NA; j2++) {
      var a0 = i * NA + j2, a1 = i * NA + (j2 + 1) % NA, b0 = a0 + NA, b1 = a1 + NA;
      idx.push(a0, b0, a1, a1, b0, b1);
    }
    // caps
    function cap(ring, flip) {
      var c = pos.length / 3, sx = 0, sy = 0, sz = 0;
      for (var k = 0; k < NA; k++) { sx += pos[(ring + k) * 3]; sy += pos[(ring + k) * 3 + 1]; sz += pos[(ring + k) * 3 + 2]; }
      pos.push(sx / NA, sy / NA, sz / NA);
      for (k = 0; k < NA; k++) { var q0 = ring + k, q1 = ring + (k + 1) % NA; if (flip) idx.push(c, q1, q0); else idx.push(c, q0, q1); }
    }
    cap(0, false); cap(NX * NA, true);
    var bodyGeo = new THREE.BufferGeometry();
    bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bodyGeo.setIndex(idx);
    bodyGeo.computeVertexNormals();

    var paint = new THREE.MeshPhysicalMaterial({ color: opts.paint || '#5a0f17', metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04 });
    var chrome = new THREE.MeshStandardMaterial({ color: '#f2f2f2', metalness: 1, roughness: 0.08 });
    var darkChrome = new THREE.MeshStandardMaterial({ color: '#b8b8b8', metalness: 1, roughness: 0.2 });
    var black = new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.85 });
    var rubber = new THREE.MeshStandardMaterial({ color: '#161616', roughness: 0.9 });
    var glass = new THREE.MeshPhysicalMaterial({ color: '#1d2228', metalness: 0, roughness: 0.03, transparent: true, opacity: 0.5, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
    var leather = new THREE.MeshStandardMaterial({ color: '#a8673a', roughness: 0.7 });
    var lens = new THREE.MeshPhysicalMaterial({ color: '#e8eef2', metalness: 0.2, roughness: 0.05, clearcoat: 1, emissive: '#fff2c8', emissiveIntensity: 0 });

    var body = new THREE.Mesh(bodyGeo, paint);
    body.castShadow = body.receiveShadow = true;
    group.add(body);

    // ---------------- greenhouse (cabin) ----------------
    var CX0 = -1.62, CX1 = 0.52;
    var Rt = curve([[-1.62, 0.0], [-1.35, 0.10], [-0.95, 0.27], [-0.55, 0.39], [-0.2, 0.42], [0.05, 0.41], [0.25, 0.31], [0.42, 0.13], [0.52, 0.0]]); // roof height above deck
    var Cw = curve([[-1.62, 0.56], [-1.0, 0.70], [-0.3, 0.72], [0.3, 0.71], [0.52, 0.70]]); // base half width
    var NCX = 110, NCA = 48;
    var cpos = [], cidx = [], cinfo = [];
    function cab(x, v) {
      // v: -1..1 across (side to side over the top)
      var base = Tf(x) - 0.005, h = Rt(x), w = Cw(x);
      var a = (v + 1) * 0.5 * Math.PI; // 0..PI
      var c = Math.cos(a), s = Math.sin(a);
      var topW = w * 0.80;
      // shape: sides tumble from w at base to topW, rounded roof
      var yy = Math.pow(s, 0.55);
      var z = c * lerp(w, topW, yy) ;
      var y = base + h * Math.pow(s, 0.35);
      return [x, y, z];
    }
    for (i = 0; i <= NCX; i++) {
      var tx = i / NCX, cx = lerp(CX0, CX1, tx);
      for (j = 0; j <= NCA; j++) {
        var v = -1 + 2 * j / NCA;
        var q = cab(cx, v);
        cpos.push(q[0], q[1], q[2]);
      }
    }
    for (i = 0; i < NCX; i++) for (j = 0; j < NCA; j++) {
      var c0 = i * (NCA + 1) + j, c1 = c0 + 1, d0 = c0 + NCA + 1, d1 = d0 + 1;
      cidx.push(c0, d0, c1, c1, d0, d1);
    }
    var cabGeo = new THREE.BufferGeometry();
    cabGeo.setAttribute('position', new THREE.Float32BufferAttribute(cpos, 3));
    cabGeo.setIndex(cidx);
    cabGeo.computeVertexNormals();
    // split faces into paint vs glass using face centroid + normal
    var nrm = cabGeo.attributes.normal.array;
    var paintIdx = [], glassIdx = [];
    function isGlass(cx_, cy_, cz_, nx_, ny_, nz_) {
      var base = Tf(cx_), h = Rt(cx_), w = Cw(cx_);
      var rel = (cy_ - base) / Math.max(h, 1e-3);
      // windshield: forward-facing band
      if (cx_ > 0.12 && nx_ > 0.30 && ny_ < 0.85 && Math.abs(cz_) < w * 0.78 && rel > 0.06) return true;
      // side windows
      if (Math.abs(nz_) > 0.50 && cx_ > -1.02 && cx_ < 0.24 && cy_ > base + 0.06 && cy_ < base + h - 0.07) {
        if (Math.abs(cx_ + 0.30) < 0.035) return false;
        return true;
      }
      // rear window on the fastback
      if (cx_ < -0.70 && cx_ > -1.42 && nx_ < -0.15 && Math.abs(cz_) < w * 0.55 && rel > 0.22) return true;
      return false;
    }
    for (var f = 0; f < cidx.length; f += 3) {
      var ia = cidx[f], ib = cidx[f + 1], ic = cidx[f + 2];
      var mx = (cpos[ia * 3] + cpos[ib * 3] + cpos[ic * 3]) / 3, my = (cpos[ia * 3 + 1] + cpos[ib * 3 + 1] + cpos[ic * 3 + 1]) / 3, mz = (cpos[ia * 3 + 2] + cpos[ib * 3 + 2] + cpos[ic * 3 + 2]) / 3;
      var nx = (nrm[ia * 3] + nrm[ib * 3] + nrm[ic * 3]) / 3, ny = (nrm[ia * 3 + 1] + nrm[ib * 3 + 1] + nrm[ic * 3 + 1]) / 3, nz = (nrm[ia * 3 + 2] + nrm[ib * 3 + 2] + nrm[ic * 3 + 2]) / 3;
      (isGlass(mx, my, mz, nx, ny, nz) ? glassIdx : paintIdx).push(ia, ib, ic);
    }
    var cabPaint = cabGeo.clone(); cabPaint.setIndex(paintIdx);
    var cabGlass = cabGeo.clone(); cabGlass.setIndex(glassIdx);
    var roof = new THREE.Mesh(cabPaint, paint); roof.castShadow = true; group.add(roof);
    var glz = new THREE.Mesh(cabGlass, glass); glz.renderOrder = 2; group.add(glz);

    // chrome window surround: trace glass boundary along side window top & bottom
    function tube(points, r, mat) {
      var c = new THREE.CatmullRomCurve3(points.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
      var m = new THREE.Mesh(new THREE.TubeGeometry(c, Math.max(8, points.length * 6), r, 8, false), mat);
      group.add(m); return m;
    }
    function cabPt(x, yAboveBase, sd) {
      // find v so that point at given height on the side
      var base = Tf(x), h = Rt(x);
      var target = Math.min(0.999, Math.max(0, yAboveBase / Math.max(h, 1e-3)));
      var s = Math.pow(target, 1 / 0.35), a = Math.asin(Math.min(1, s));
      var w = Cw(x), z = Math.cos(a) * lerp(w, w * 0.8, Math.pow(s, 0.55));
      return [x, base + yAboveBase, sd * (z + 0.006)];
    }
    [-1, 1].forEach(function (sd) {
      var top = [], bot = [];
      for (var k = 0; k <= 24; k++) {
        var xx = lerp(-1.02, 0.26, k / 24);
        top.push(cabPt(xx, Math.min(Rt(xx) - 0.075, 0.33), sd));
        bot.push(cabPt(xx, 0.06, sd));
      }
      tube(top, 0.008, chrome); tube(bot, 0.008, chrome);
      tube([cabPt(-0.30, 0.06, sd), cabPt(-0.30, Rt(-0.30) - 0.075, sd)], 0.009, chrome);
    });
    // windshield frame
    (function () {
      var pts = [];
      for (var k = 0; k <= 20; k++) {
        var v = -0.78 + 1.56 * k / 20;
        var xx = 0.13;
        var b = Tf(xx), w = Cw(xx) * v;
        pts.push([xx + 0.005, b + Rt(xx) * 0.985, w * 0.9]);
      }
      tube(pts, 0.008, chrome);
    })();

    // interior hints: seats + wood steering wheel
    [-0.33, 0.33].forEach(function (z) {
      var cush = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.46), leather); cush.position.set(-0.30, 0.40, z); group.add(cush);
      var back = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.52, 0.44), leather); back.position.set(-0.58, 0.66, z); back.rotation.z = 0.22; group.add(back);
    });
    var wheelW = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.014, 10, 40), new THREE.MeshStandardMaterial({ color: '#7a4a24', roughness: 0.4 }));
    wheelW.position.set(0.18, 0.98, 0.33); wheelW.rotation.y = Math.PI / 2; wheelW.rotation.x = 0; wheelW.rotation.z = 0.5; group.add(wheelW);
    var dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 1.25), paint); dash.position.set(0.42, 0.88, 0); group.add(dash);
    var mirror = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.16), chrome); mirror.position.set(0.30, Tf(0.3) + Rt(0.3) - 0.06, 0); group.add(mirror);

    // ---------------- front end ----------------
    function surfY(x, z) { // approximate top surface height of body at (x,z)
      var W = Wf(x), u = Math.min(1, Math.abs(z) / W);
      return Tf(x) + Ff(x) * Math.exp(-Math.pow((u - 0.7) / 0.22, 2));
    }
    // oval grille
    var gx = 2.245, gy = 0.405, ga = 0.33, gb = 0.15;
    var ringShape = new THREE.EllipseCurve(0, 0, ga, gb, 0, Math.PI * 2);
    var rpts = ringShape.getPoints(64).map(function (p) { return new THREE.Vector3(gx - Math.pow(Math.abs(p.x) / ga, 2) * 0.06, gy + p.y, p.x); });
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rpts, true), 128, 0.018, 10, true), chrome));
    var mouth = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: '#050505', roughness: 1 }));
    mouth.scale.set(ga * 0.98, gb * 0.98, 1); mouth.rotation.y = Math.PI / 2; mouth.position.set(gx - 0.05, gy, 0); group.add(mouth);
    // grille grid
    for (var gz = -ga + 0.04; gz < ga; gz += 0.05) {
      var hh = gb * Math.sqrt(Math.max(0, 1 - Math.pow(gz / ga, 2)));
      if (hh < 0.02) continue;
      var bar = new THREE.Mesh(new THREE.BoxGeometry(0.008, hh * 2, 0.007), darkChrome);
      bar.position.set(gx - 0.02 - Math.pow(Math.abs(gz) / ga, 2) * 0.05, gy, gz); group.add(bar);
    }
    for (var gyy = -gb + 0.035; gyy < gb; gyy += 0.045) {
      var ww = ga * Math.sqrt(Math.max(0, 1 - Math.pow(gyy / gb, 2)));
      var hb = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.007, ww * 2), darkChrome);
      hb.position.set(gx - 0.03, gy + gyy, 0); group.add(hb);
    }
    // headlights (fender fronts)
    var headlights = [];
    [-1, 1].forEach(function (sd) {
      var hx = 2.13, hz = sd * 0.53, hy = 0.585, yaw = sd * 0.35;
      var bez = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.016, 14, 48), chrome);
      bez.position.set(hx + 0.01, hy, hz); bez.rotation.y = Math.PI / 2 + yaw; group.add(bez);
      var l = new THREE.Mesh(new THREE.SphereGeometry(0.30, 32, 16, 0, Math.PI * 2, 0, 0.33), lens);
      l.rotation.z = -Math.PI / 2; l.position.set(hx - 0.27, hy, hz); 
      var lg = new THREE.Group(); lg.position.set(hx, hy, hz); lg.rotation.y = yaw; l.position.set(-0.285, 0, 0); lg.add(l); group.add(lg);
      var cup = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), new THREE.MeshStandardMaterial({ color: '#d0d0d0', metalness: 1, roughness: 0.15 }));
      cup.rotation.y = Math.PI / 2; cup.position.set(-0.02, 0, 0); lg.add(cup);
      headlights.push(l);
      // fog / parking lamp
      var fl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), lens); fl.position.set(2.17, 0.37, sd * 0.47); group.add(fl);
      var fr = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 8, 24), chrome); fr.position.set(2.18, 0.37, sd * 0.47); fr.rotation.y = Math.PI / 2; group.add(fr);
    });
    // front bumper: slim chrome blade wrapping around + overriders
    (function () {
      var pts = [];
      for (var k = 0; k <= 30; k++) {
        var zz = -0.80 + 1.60 * k / 30;
        var u = Math.abs(zz) / 0.80;
        pts.push([2.285 - Math.pow(u, 2.4) * 0.40, 0.30 + Math.pow(u, 3) * 0.03, zz]);
      }
      var m = tube(pts, 0.032, chrome); m.scale.y = 0.55; m.position.y = 0.135;
      [-1, 1].forEach(function (sd) {
        var o = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.15, 8, 16), chrome);
        o.position.set(2.30, 0.35, sd * 0.26); o.rotation.z = -0.15; group.add(o);
      });
    })();
    // rear bumper
    (function () {
      var pts = [];
      for (var k = 0; k <= 30; k++) {
        var zz = -0.82 + 1.64 * k / 30, u = Math.abs(zz) / 0.82;
        pts.push([-2.24 + Math.pow(u, 2.2) * 0.36, 0.36, zz]);
      }
      var m = tube(pts, 0.03, chrome); m.scale.y = 0.6; m.position.y = 0.145;
    })();
    // bonnet scoop
    var scoop = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.22, 8, 16), new THREE.MeshStandardMaterial({ color: '#2a050a', roughness: 0.6 }));
    scoop.rotation.x = Math.PI / 2; scoop.scale.set(1, 1, 0.35); scoop.position.set(1.15, surfY(1.15, 0) - 0.008, 0); group.add(scoop);
    var scoopLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 8, 16), paint);
    scoopLip.rotation.x = Math.PI / 2; scoopLip.scale.set(1.0, 1, 0.45); scoopLip.position.set(1.08, surfY(1.08, 0) + 0.004, 0); group.add(scoopLip);

    // ---------------- sides ----------------
    function sideZ(x, y, sd) { // z on the outer body surface at (x,y) approx
      var W = Wf(x), B = Bf(x), T = Tf(x), belt = lerp(B, T, 0.52);
      var s = (y - belt) / (y > belt ? (T - belt) : (belt - B));
      s = Math.max(-0.999, Math.min(0.999, s));
      var a = Math.asin(Math.sign(s) * Math.pow(Math.abs(s), 2.6 / 2));
      var c = Math.cos(a);
      var z = W * Math.pow(c, 2 / 2.6);
      z *= 1 - (s > 0 ? 0.10 : 0.12) * s * s;
      return sd * (z + 0.004);
    }
    [-1, 1].forEach(function (sd) {
      // rocker chrome strip
      var pts = [];
      for (var k = 0; k <= 30; k++) { var xx = lerp(-0.86, 0.84, k / 30); pts.push([xx, 0.30, sideZ(xx, 0.30, sd)]); }
      tube(pts, 0.009, chrome);
      // side vent behind front wheel with louvers
      for (var lv = 0; lv < 5; lv++) {
        var vx = 0.62 + lv * 0.055, vy = 0.60;
        var louver = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.012), chrome);
        louver.position.set(vx, vy, sideZ(vx, vy, sd)); louver.rotation.z = 0.12; group.add(louver);
      }
      var vpts = [];
      for (k = 0; k <= 12; k++) { xx = lerp(0.58, 0.95, k / 12); vpts.push([xx, 0.55 + 0.004 * k, sideZ(xx, 0.55, sd) + sd * 0.004]); }
      tube(vpts, 0.006, chrome);
      var vh = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.11), new THREE.MeshStandardMaterial({ color: '#0a0204', roughness: 1, side: THREE.DoubleSide }));
      vh.position.set(0.74, 0.60, sideZ(0.74, 0.60, sd) - sd * 0.001); vh.rotation.y = sd > 0 ? 0 : Math.PI; group.add(vh);
      // door handle
      var dh = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.09, 6, 10), chrome);
      dh.rotation.z = Math.PI / 2; dh.position.set(-0.55, 0.80, sideZ(-0.55, 0.80, sd) + sd * 0.01); group.add(dh);
      // door shut line (dark thin)
      var dl = [];
      for (k = 0; k <= 16; k++) { var yy = lerp(0.24, 0.88, k / 16); dl.push([-0.62 - 0.03 * Math.sin(k / 16 * Math.PI), yy, sideZ(-0.62, yy, sd) + sd * 0.001]); }
      tube(dl, 0.003, black);
      var dl2 = [];
      for (k = 0; k <= 16; k++) { yy = lerp(0.24, 0.88, k / 16); dl2.push([0.56, yy, sideZ(0.56, yy, sd) + sd * 0.001]); }
      tube(dl2, 0.003, black);
    });
    // tail lights
    [-1, 1].forEach(function (sd) {
      var tl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), new THREE.MeshStandardMaterial({ color: '#7a0000', emissive: '#300000', roughness: 0.2 }));
      tl.position.set(-2.14, 0.58, sd * 0.56); group.add(tl);
    });

    // ---------------- wheels ----------------
    function makeWheel() {
      var w = new THREE.Group();
      var tire = new THREE.Mesh(new THREE.TorusGeometry(WR - 0.075, 0.075, 24, 64), rubber);
      tire.scale.z = 1.25; w.add(tire);
      var rim = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.15, 48, 1, true), chrome);
      rim.rotation.x = Math.PI / 2; w.add(rim);
      var lip = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.012, 8, 48), chrome); lip.position.z = 0.075; w.add(lip);
      // wire spokes: two rings of crossing spokes from hub to rim
      var spokeMat = new THREE.MeshStandardMaterial({ color: '#dcdcdc', metalness: 1, roughness: 0.15 });
      var N = 48;
      for (var k = 0; k < N; k++) {
        var a = k / N * Math.PI * 2, off = (k % 2 ? 0.22 : -0.22);
        var hub = new THREE.Vector3(Math.cos(a + off) * 0.05, Math.sin(a + off) * 0.05, k % 3 === 0 ? 0.06 : 0.0);
        var rimP = new THREE.Vector3(Math.cos(a) * 0.228, Math.sin(a) * 0.228, 0.02);
        var dir = new THREE.Vector3().subVectors(rimP, hub), len = dir.length();
        var sp = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, len, 4), spokeMat);
        sp.position.copy(hub).add(rimP).multiplyScalar(0.5);
        sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        w.add(sp);
      }
      var hubC = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.10, 24), chrome); hubC.rotation.x = Math.PI / 2; hubC.position.z = 0.06; w.add(hubC);
      // knock-off spinner (two ears)
      var ear = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.025), chrome); ear.position.z = 0.12; w.add(ear);
      var cap = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), chrome); cap.position.z = 0.115; w.add(cap);
      var disc = new THREE.Mesh(new THREE.CircleGeometry(0.235, 48), new THREE.MeshStandardMaterial({ color: '#202020', metalness: 0.6, roughness: 0.4 })); disc.position.z = -0.05; w.add(disc);
      w.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
      return w;
    }
    var wheels = [];
    [[AXLE_F, 1], [AXLE_F, -1], [AXLE_R, 1], [AXLE_R, -1]].forEach(function (p) {
      var w = makeWheel();
      w.position.set(p[0], WR, p[1] * TRACK);
      if (p[1] < 0) w.rotation.y = Math.PI;
      group.add(w); wheels.push(w);
    });

    group.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    glz.castShadow = false;

    // headlight lights
    var beams = [];
    [-1, 1].forEach(function (sd) {
      var sl = new THREE.SpotLight('#ffe6b0', 0, 18, 0.45, 0.5, 1.2);
      sl.position.set(2.05, 0.66, sd * 0.6); sl.target.position.set(6, 0, sd * 0.9);
      group.add(sl); group.add(sl.target); beams.push(sl);
    });

    return {
      group: group,
      wheels: wheels,
      setPaint: function (hex) { paint.color.set(hex); },
      setLights: function (on) {
        lens.emissiveIntensity = on ? 2.5 : 0;
        beams.forEach(function (b) { b.intensity = on ? 30 : 0; });
      }
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = buildCoupe;
  else root.buildCoupe = buildCoupe;
})(this);
