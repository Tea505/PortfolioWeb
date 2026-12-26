(function () {
  var c = document.getElementById("sky"),
    x = c.getContext("2d"),
    W,
    H,
    dpr = Math.min(devicePixelRatio || 1, 2);
  var mx = -999,
    my = -999,
    tx = 0,
    ty = 0,
    warp = 0,
    warpOn = false,
    sv = 0,
    lastY = scrollY,
    shock = [];
  var reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
  var disk = [],
    stars = [];
  function size() {
    W = innerWidth;
    H = innerHeight;
    c.width = W * dpr;
    c.height = H * dpr;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  addEventListener("resize", size);
  function rd() {
    return {
      a: Math.random() * 6.283,
      r: 70 + Math.pow(Math.random(), 1.6) * Math.min(W, 900) * 0.5,
      s: Math.random() * 0.7 + 0.6,
      z: Math.random() * 1.4 + 0.4,
      h: Math.random(),
    };
  }
  for (var i = 0; i < (innerWidth < 700 ? 500 : 1100); i++) disk.push(rd());
  for (var i = 0; i < (innerWidth < 700 ? 90 : 200); i++)
    stars.push({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: 0,
      vy: 0,
      z: Math.random() * 1.5 + 0.3,
      ox: 0,
      oy: 0,
    });
  stars.forEach(function (s) {
    s.ox = s.x;
    s.oy = s.y;
  });
  addEventListener("pointermove", function (e) {
    mx = e.clientX;
    my = e.clientY;
    tx = mx / W - 0.5;
    ty = my / H - 0.5;
    cur.style.transform = "translate(" + mx + "px," + my + "px)";
  });
  var ptype = "mouse";
  function feed(x, y) {
    shock.push({ x: x, y: y, t: 0 });
    var dx = x - cx,
      dy = y - cy,
      d = Math.hypot(dx, dy) + 1;
    fall.push({ x: x, y: y, vx: (-dy / d) * 3, vy: (dx / d) * 3 });
  }
  addEventListener("pointerdown", function (e) {
    ptype = e.pointerType;
    if (e.target.closest && e.target.closest("a,button,.card")) return;
    if (e.pointerType === "mouse") {
      feed(e.clientX, e.clientY);
      drag = true;
      lx = e.clientX;
      ly = e.clientY;
    }
  });
  addEventListener("click", function (e) {
    if (ptype === "mouse" || (e.target.closest && e.target.closest("a,button,.card,header,nav")))
      return;
    feed(e.clientX, e.clientY);
  });
  addEventListener("pointermove", function (e) {
    if (!drag) return;
    dY += (e.clientX - lx) * 0.004;
    dI = Math.max(-0.3, Math.min(1, dI + (e.clientY - ly) * 0.004));
    lx = e.clientX;
    ly = e.clientY;
  });
  addEventListener("pointerup", function () {
    drag = false;
  });
  var cur = document.getElementById("cur");
  document.querySelectorAll("a,button,.card").forEach(function (el) {
    el.addEventListener("pointerenter", function () {
      cur.classList.add("on");
    });
    el.addEventListener("pointerleave", function () {
      cur.classList.remove("on");
    });
  });
  var MOB = matchMedia("(pointer:coarse)").matches || innerWidth < 700;
  var cx = 0,
    cy = 0,
    sy = 0,
    uT = 0,
    ps = 0,
    flare = 0,
    dY = 0,
    dI = 0,
    drag = false,
    lx = 0,
    ly = 0,
    fall = [];
  var bhc = document.getElementById("bh"),
    gl = bhc.getContext("webgl", { antialias: false, alpha: false }),
    U = {},
    sc = MOB ? 0.55 : 1,
    ft = 0,
    fc = 0,
    lt = performance.now(),
    pext = null,
    pg = null,
    glOk = false;
  var introY = 0;
  function glsize() {
    introY = document.getElementById("name").offsetTop;
    bhc.width = Math.floor(innerWidth * sc);
    bhc.height = Math.floor(innerHeight * sc);
    if (gl) gl.viewport(0, 0, bhc.width, bhc.height);
  }
  if (gl) {
    try {
      function sh(t, src) {
        var o = gl.createShader(t);
        gl.shaderSource(o, src);
        gl.compileShader(o);
        return o;
      }
      // compile on a background thread where supported, so the loader never freezes
      pext = gl.getExtension("KHR_parallel_shader_compile");
      pg = gl.createProgram();
      gl.attachShader(
        pg,
        sh(gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"),
      );
      gl.attachShader(
        pg,
        sh(
          gl.FRAGMENT_SHADER,
          `
      precision highp float;
      uniform vec4 uShade;uniform vec2 uRes,uC;uniform float uR,uT,uInc,uYaw,uExp,uDist,uWarp,uFlare;
      float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.1+7.;a*=.5;}return s;}
      vec3 stars(vec3 d){vec3 col=vec3(0.);
        for(int L=0;L<3;L++){float k=40.+float(L)*50.,fl=float(L);vec3 p=d*k,c=floor(p)+fl*13.,f=p-floor(p)-.5;
          float h=h3(c);vec3 o=vec3(h3(c+1.),h3(c+2.),h3(c+3.))-.5;float dd=length(f-o*.6);
          float b=step(.78+.05*fl,h)*(.5+3.*pow(h3(c+9.),4.))*(.85+.15*sin(uT*2.+h*60.));
          col+=mix(vec3(1.,.75,.5),vec3(.65,.78,1.),h3(c+5.))*b*(smoothstep(.2,0.,dd)+exp(-dd*dd*30.)*.35);}
      return col;}

      float pat(float a,float rho){vec2 cs=vec2(cos(a),sin(a));float sp=a+log(rho)*2.2;
      return fbm(vec2(cos(sp),sin(sp))*rho*1.2+rho*.9)*.6+fbm(cs*rho*6.+vec2(rho*5.,-rho*3.))*.4;}
      vec3 bb(float t){return mix(mix(vec3(.55,.08,.01),vec3(1.,.5,.12),smoothstep(.15,.6,t)),mix(vec3(1.,.8,.45),vec3(1.,.97,.9),smoothstep(1.1,1.8,t)),smoothstep(.6,1.2,t));}
      
      void main(){
        vec2 uv=(gl_FragCoord.xy-uC)/uR*.12;
        float ci=cos(-uInc),si=sin(-uInc),cy=cos(uYaw),sy=sin(uYaw);
        mat3 Rx=mat3(1.,0.,0.,0.,ci,-si,0.,si,ci);mat3 Ry=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy);mat3 M=Ry*Rx;
        vec3 pos=M*vec3(0.,0.,-uDist),vel=normalize(M*vec3(uv,1.));
        float h2=dot(cross(pos,vel),cross(pos,vel));pos+=vel*h1(gl_FragCoord.xy)*.3;
        vec3 col=vec3(0.);float tr=1.;bool hit=false;float pg=0.;
          for(int i=0;i<${MOB ? 150 : 240};i++){
              float r=length(pos);
              if(r<1.){hit=true;break;}
              if(r>30.&&dot(pos,vel)>0.)break;
              float dt=clamp(.06*(r-.8),.02,.55);if(abs(pos.y)<1.5&&r<13.)dt=min(dt,.05+.4*abs(pos.y));
              vel=normalize(vel-1.5*h2*pos/(r*r*r*r*r)*dt);
              pos+=vel*dt;pg+=exp(-pow((r-1.5)*10.,2.))*dt;
              float rho=length(pos.xz);
              if(rho>2.6&&rho<12.&&abs(pos.y)<1.2){
                float th=.035+.03*rho,dens=exp(-pos.y*pos.y/(th*th));
                float om=1.4/pow(rho,1.5),P=60.,t0=mod(uT,P),t1=mod(uT+P*.5,P),q0=1.-smoothstep(P-6.,P,t0),q1=1.-smoothstep(P-6.,P,t1),qs=q0+q1,ab=atan(pos.z,pos.x);
                float pt=pat(ab-om*t0,rho)*q0/qs;if(q1>.002)pt+=pat(ab-om*t1,rho)*q1/qs;
                float grain=.7+.6*(vn(vec2(rho*9.,1.))*.5+vn(vec2(rho*23.,3.))*.5);
                float arm=.75+.25*cos(2.*ab-uT*.9+log(rho)*2.5);
                float n=clamp(pt*1.3-.1,0.,1.2)*grain*arm;
                vec3 tg=normalize(vec3(-pos.z,0.,pos.x));
                float D=1./(1.-sqrt(.5/rho)*.95*dot(tg,-vel));
                float T=pow(2.8/rho,.7)*D*(.85+uWarp*.5)*(.8+.4*n);
                float fo=pow(2.8/rho,1.5)*smoothstep(12.,8.,rho)*pow(D,3.);
                float rim=exp(-pow((rho-2.95)*6.,2.))*1.6;
                float e=(1.+uFlare*2.)*dens*(.18+1.7*n+rim)*fo*smoothstep(2.6,3.2,rho);
                col+=tr*bb(T)*e*dt*7.;
                float hz=exp(-pos.y*pos.y/(th*th*30.));
                col+=tr*bb(T*.8)*hz*fo*(.12+.5*n)*smoothstep(2.6,3.4,rho)*dt*.9;
                tr*=exp(-dens*dt*2.2);
            }
          }
        if(!hit)col+=tr*(stars(normalize(vel))*2.+vec3(1.,.78,.5)*min(pg,3.)*.8);
        // the side the opening text sits on glows low and warm, then brightens gradually toward the hole
        float k=clamp((mix(gl_FragCoord.x/uRes.x,1.-gl_FragCoord.y/uRes.y,uShade.x)-uShade.y)/(uShade.z-uShade.y),0.,1.);
        k=(1.-k*k*k*(k*(k*6.-15.)+10.))*uShade.w;
        col*=exp(-k*vec3(2.8,3.5,4.5));
        col*=uExp*1.3;col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);col=pow(clamp(col,0.,1.),vec3(.95));
        // a grain too fine to see, so dark gradients don't show steps
        col+=(h1(gl_FragCoord.xy+fract(uT))-.5)/200.;
      gl_FragColor=vec4(col,1.);
    }`,
        ),
      );
      gl.linkProgram(pg);
    } catch (err) {
      console.error(err);
      gl = null;
    }
  }
  function setup() {
    if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) throw gl.getProgramInfoLog(pg);
    gl.useProgram(pg);
    var bf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var lc = gl.getAttribLocation(pg, "p");
    gl.enableVertexAttribArray(lc);
    gl.vertexAttribPointer(lc, 2, gl.FLOAT, false, 0, 0);
    [
      "uRes",
      "uC",
      "uR",
      "uT",
      "uInc",
      "uYaw",
      "uExp",
      "uDist",
      "uWarp",
      "uFlare",
      "uShade",
    ].forEach(function (n) {
      U[n] = gl.getUniformLocation(pg, n);
    });
    glOk = true;
  }
  function glReady() {
    if (!gl || glOk) return true;
    if (pext && !gl.getProgramParameter(pg, pext.COMPLETION_STATUS_KHR)) return false;
    try {
      setup();
    } catch (err) {
      console.error(err);
      gl = null;
    }
    return true;
  }
  glsize();
  addEventListener("resize", glsize);
  function render(cx, cy, R, p) {
    if (!glReady() || !gl) return;
    var nw = performance.now();
    ft += nw - lt;
    lt = nw;
    fc++;
    if (fc == 40) {
      var av = ft / 40;
      ft = 0;
      fc = 0;
      if (av > 24 && sc > (MOB ? 0.35 : 0.45)) {
        sc = Math.max(MOB ? 0.35 : 0.45, sc - 0.1);
        glsize();
      } else if (av < 10 && sc < (MOB ? 0.7 : 1)) {
        sc = Math.min(MOB ? 0.7 : 1, sc + 0.1);
        glsize();
      }
    }
    uT += reduce ? 0 : 0.03 * (1 + warp * 5);
    gl.uniform2f(U.uRes, bhc.width, bhc.height);
    gl.uniform2f(U.uC, cx * sc, (H - cy) * sc);
    gl.uniform1f(U.uR, R * sc);
    gl.uniform1f(U.uT, uT);
    gl.uniform1f(U.uInc, 0.17 + ty * 0.2 + dI);
    gl.uniform1f(U.uYaw, tx * 0.18 + dY);
    gl.uniform1f(U.uDist, (14 - p * 3.5) * (1 - 0.45 * warp));
    gl.uniform1f(U.uWarp, warp);
    gl.uniform1f(U.uFlare, flare);
    // shade behind the opening text: from the left on wide screens, from the name down on phones
    var on = Math.max(0, 1 - scrollY / H);
    on = on * on * (3 - 2 * on);
    if (W < 700) gl.uniform4f(U.uShade, 1, introY / H + 0.18, introY / H - 0.24, on);
    else gl.uniform4f(U.uShade, 0, W < 1100 ? 0.36 : 0.24, W < 1100 ? 1.06 : 0.96, on);
    gl.uniform1f(
      U.uExp,
      (1.1 - Math.min(0.5, (scrollY / H) * 0.6)) * (W < 700 ? 0.7 : 1) * (1 + warp * 0.3),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  var warmed = false;
  function frame() {
    // the loader covers the screen: render one warm-up frame, then pause the ray marcher
    if (document.documentElement.classList.contains("loading") && (warmed || !glReady())) {
      lt = performance.now();
      return requestAnimationFrame(frame);
    }
    warmed = true;
    var p = scrollY / Math.max(1, document.body.scrollHeight - H);
    sv += (scrollY - lastY - sv) * 0.1;
    lastY = scrollY;
    warp += ((warpOn ? 1 : 0) - warp) * 0.06;
    if (!drag) {
      dY *= 0.993;
      dI *= 0.993;
    }
    var tcx = W * (W < 700 ? 0.5 : 0.7) + tx * -40,
      // on phones the hole sits above the opening text, then drifts to the middle as you scroll
      tcy = H * (0.5 - (W < 700 ? 0.24 * Math.max(0, 1 - scrollY / H) : 0)) + ty * -30;
    cx += (tcx - cx) * 0.08;
    cy += (tcy - cy) * 0.08;
    var R = Math.min(W, H) * 0.1,
      tilt = 0.28 + ty * 0.25 + Math.abs(sv) * 0.004;
    x.clearRect(0, 0, W, H);
    // free stars: gravity toward cursor and the black hole
    x.globalCompositeOperation = "lighter";
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var dx = mx - s.x,
        dy = my - s.y,
        d = Math.hypot(dx, dy) + 1;
      if (d < 220) {
        var f = ((220 - d) / 220) * 0.35;
        s.vx += (dx / d) * f;
        s.vy += (dy / d) * f;
      }
      var bx = cx - s.x,
        by = cy - s.y,
        bd = Math.hypot(bx, by) + 1;
      var gk = 4 / bd - warp * (0.35 + bd * 0.0009);
      s.vx += (bx / bd) * gk;
      s.vy += (by / bd) * gk;
      for (var k = 0; k < shock.length; k++) {
        var sh = shock[k],
          ex = s.x - sh.x,
          ey = s.y - sh.y,
          ed = Math.hypot(ex, ey) + 1,
          w = Math.abs(ed - sh.t * 9);
        if (w < 40) {
          s.vx += (ex / ed) * 1.2;
          s.vy += (ey / ed) * 1.2;
        }
      }
      s.vx += (s.ox - s.x) * 0.0008 * (1 - warp);
      s.vy += (s.oy - s.y) * 0.0008 * (1 - warp);
      s.vx *= 0.95;
      s.vy *= 0.95;
      s.x += s.vx;
      s.y += s.vy - sv * 0.05 * s.z;
      if (
        bd < R * 1.4 ||
        (warp > 0.05 && (s.x < -20 || s.x > W + 20 || s.y < -20 || s.y > H + 20))
      ) {
        if (warp > 0.05) {
          var ra = Math.random() * 6.283,
            rr = R * 2 + Math.random() * R * 3;
          s.x = cx + Math.cos(ra) * rr;
          s.y = cy + Math.sin(ra) * rr;
        } else {
          s.x = Math.random() * W;
          s.y = Math.random() * H;
        }
        s.ox = s.x;
        s.oy = s.y;
        s.vx = s.vy = 0;
      }
      var len = Math.min(70, Math.hypot(s.vx, s.vy) * 2 + warp * 70 * s.z);
      var a = Math.atan2(s.vy, s.vx);
      x.strokeStyle = "rgba(220,225,255," + (0.35 + s.z * 0.25) + ")";
      x.lineWidth = s.z * 0.8;
      x.beginPath();
      x.moveTo(s.x, s.y);
      x.lineTo(s.x - Math.cos(a) * len, s.y - Math.sin(a) * len - 0.01);
      x.stroke();
    }
    for (var k = shock.length - 1; k >= 0; k--) {
      var sh = shock[k];
      sh.t++;
      x.strokeStyle = "rgba(255,180,110," + (1 - sh.t / 50) + ")";
      x.lineWidth = 2;
      x.beginPath();
      x.arc(sh.x, sh.y, sh.t * 9, 0, 6.283);
      x.stroke();
      if (sh.t > 50) shock.splice(k, 1);
    }
    for (var k = fall.length - 1; k >= 0; k--) {
      var f = fall[k],
        dx = cx - f.x,
        dy = cy - f.y,
        d = Math.hypot(dx, dy) + 1,
        ac = 220 / d;
      f.vx = (f.vx + (dx / d) * ac) * 0.985;
      f.vy = (f.vy + (dy / d) * ac) * 0.985;
      f.x += f.vx;
      f.y += f.vy;
      var sp = Math.hypot(f.vx, f.vy),
        ln = Math.min(170, sp * 5 * (1 + (R * 3) / d));
      x.strokeStyle = "rgba(255," + (170 + Math.min(80, sp * 4)) + ",120,.9)";
      x.lineWidth = Math.max(0.8, Math.min(4, d / 90));
      x.lineCap = "round";
      x.beginPath();
      x.moveTo(f.x, f.y);
      x.lineTo(f.x - (f.vx / (sp + 0.01)) * ln, f.y - (f.vy / (sp + 0.01)) * ln);
      x.stroke();
      if (d < R * 1.4) {
        flare = Math.min(2, flare + 0.9);
        fall.splice(k, 1);
        shock.push({ x: cx, y: cy, t: 0 });
      }
    }
    flare *= 0.95;
    x.globalCompositeOperation = "source-over";
    ps += (p - ps) * 0.06;
    render(cx, cy, R, ps);
    requestAnimationFrame(frame);
  }
  frame();
  // scroll depth meter + spaghettification of headings
  var bar = document.querySelector("#depth i"),
    lab = document.querySelector("#depth b"),
    hs = document.querySelectorAll("h2");
  var names = ["Outer space", "Accretion disk", "Photon sphere", "Event horizon", "Singularity"];
  var lastP = -1,
    lastV = -1;
  function onscroll() {
    // nothing to update while the loader covers the page
    if (document.documentElement.classList.contains("loading")) return;
    var p = scrollY / Math.max(1, document.body.scrollHeight - innerHeight),
      v = Math.round(Math.min(1.6, Math.abs(sv) / 22) * 100) / 100;
    if (p === lastP && v === lastV) return;
    lastP = p;
    lastV = v;
    bar.style.height = p * 100 + "%";
    lab.style.top = p * 100 + "%";
    lab.textContent = names[Math.min(4, Math.floor(p * 4.99))];
    hs.forEach(function (h) {
      h.style.transform = reduce
        ? ""
        : "scaleY(" +
          (1 + v * 0.35) +
          ") scaleX(" +
          (1 - v * 0.12) +
          ") skewX(" +
          -sv * 0.12 +
          "deg)";
    });
  }
  addEventListener("scroll", onscroll, { passive: true });
  setInterval(onscroll, 60);
  onscroll();
  // name decode effect
  var nm = document.getElementById("name"),
    final = ["Muhammad", "Tauha"],
    ch = "01#*+=<>/\\";
  function startDecode() {
    if (reduce) return;
    var f = 0;
    var iv = setInterval(function () {
      f++;
      nm.innerHTML = final
        .map(function (w) {
          return w
            .split("")
            .map(function (c, i) {
              return f / 2 > i + 2 ? c : ch[(Math.random() * ch.length) | 0];
            })
            .join("");
        })
        .join("<br>");
      if (f > 18) {
        clearInterval(iv);
        nm.innerHTML = "Muhammad<br>Tauha";
      }
    }, 55);
  }
  if (document.getElementById("loader")) document.addEventListener("portfolio:ready", startDecode);
  else startDecode();
  // project clips play by themselves while they're on screen
  (function () {
    var net = navigator.connection || {};
    if (reduce || net.saveData || !("IntersectionObserver" in window)) return;
    var watcher = new IntersectionObserver(
      function (es) {
        es.forEach(function (e) {
          var v = e.target;
          if (!e.isIntersecting) return v.pause();
          v.muted = true;
          var p = v.play();
          if (p && p.catch) p.catch(function () {});
        });
      },
      { threshold: 0.5 },
    );
    document.querySelectorAll(".clip video").forEach(function (v) {
      watcher.observe(v);
    });
  })();
  // card tilt and light
  document.querySelectorAll(".card").forEach(function (el) {
    el.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var r = el.getBoundingClientRect(),
        px = (e.clientX - r.left) / r.width,
        py = (e.clientY - r.top) / r.height;
      el.style.setProperty("--mx", px * 100 + "%");
      el.style.setProperty("--my", py * 100 + "%");
      el.style.transform =
        "rotateY(" + (px - 0.5) * 14 + "deg) rotateX(" + (0.5 - py) * 14 + "deg) translateZ(10px)";
    });
    el.addEventListener("pointerleave", function () {
      el.style.transform = "";
    });
  });
  // buttons pull toward the cursor
  document.querySelectorAll(".btn").forEach(function (b) {
    b.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var r = b.getBoundingClientRect();
      b.style.transform =
        "translate(" +
        (e.clientX - r.left - r.width / 2) * 0.25 +
        "px," +
        (e.clientY - r.top - r.height / 2) * 0.4 +
        "px)";
    });
    b.addEventListener("pointerleave", function () {
      b.style.transform = "";
    });
  });
  // skill orbits
  var rings = [
      { n: "Web", c: "#ff8a3d", r: 0.2, t: 22, l: ["HTML", "CSS", "JavaScript"] },
      {
        n: "Languages",
        c: "#9b82ff",
        r: 0.335,
        t: 36,
        l: ["Java", "Python", "Kotlin", "C++", "C#"],
      },
      {
        n: "Frameworks",
        c: "#ffd9a8",
        r: 0.47,
        t: 54,
        l: ["React", "Node.js", "Flutter", "Drupal"],
      },
      {
        n: "Tools",
        c: "#82ff9b",
        r: 0.6,
        t: 72,
        l: ["IntelliJ IDEA", "Android Studio", "VS Code", "Visual Studio", "Git", "GitHub"],
      },
    ],
    o = document.getElementById("orbit");
  rings.forEach(function (g, idx) {
    var d = document.createElement("div");
    d.className = "ring";
    d.style.cssText =
      "--t:" +
      g.t +
      "s;--c:" +
      g.c +
      ";left:" +
      (50 - g.r * 100) +
      "%;top:" +
      (50 - g.r * 100) +
      "%;width:" +
      g.r * 200 +
      "%;height:" +
      g.r * 200 +
      "%";
    g.l.forEach(function (n, i) {
      var sp = document.createElement("span");
      sp.innerHTML = "<em><i></i><b>" + n + "</b></em>";
      sp.style.cssText = "--a:" + (360 / g.l.length) * i + "deg";
      sp.dataset.k = g.r;
      d.appendChild(sp);
    });
    o.appendChild(d);
  });
  rings.forEach(function (g, idx) {
    var d = document.createElement("div");
    d.className = "ring tr";
    d.style.cssText =
      "--t:" +
      g.t +
      "s;--c:" +
      g.c +
      ";left:" +
      (50 - g.r * 100) +
      "%;top:" +
      (50 - g.r * 100) +
      "%;width:" +
      g.r * 200 +
      "%;height:" +
      g.r * 200 +
      "%";
    var nn = g.l.length,
      ff = [0, nn % 2 ? 2 : nn / 2].map(function (k) {
        return ((((360 / nn) * (k + 0.5) - 270 + 360) % 360) / 360) * 100;
      });
    var sv = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    sv.setAttribute("class", "rt");
    sv.innerHTML =
      '<defs><path id="rp' +
      idx +
      '"/></defs><text text-anchor="middle"><textPath href="#rp' +
      idx +
      '" startOffset="' +
      ff[0] +
      '%">' +
      g.n +
      '</textPath></text><text text-anchor="middle"><textPath href="#rp' +
      idx +
      '" startOffset="' +
      ff[1] +
      '%">' +
      g.n +
      "</textPath></text>";
    d.appendChild(sv);
    o.appendChild(d);
  });
  function fit() {
    var w = o.clientWidth;
    o.querySelectorAll(".ring span").forEach(function (sp) {
      sp.style.setProperty("--r", sp.dataset.k * w + "px");
    });
    o.querySelectorAll(".ring.tr").forEach(function (d) {
      var S = d.clientWidth,
        q = S / 2 - 4,
        sv = d.firstChild;
      sv.setAttribute("viewBox", "0 0 " + S + " " + S);
      sv.querySelector("path").setAttribute(
        "d",
        "M" +
          S / 2 +
          " " +
          (S / 2 - q) +
          "a" +
          q +
          " " +
          q +
          " 0 1 1 0 " +
          2 * q +
          "a" +
          q +
          " " +
          q +
          " 0 1 1 0 " +
          -2 * q,
      );
    });
  }
  fit();
  addEventListener("resize", fit);
  // counters
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var n = e.target,
        t = +n.dataset.n,
        t0 = Date.now();
      io.unobserve(n);
      // timed, so a slow device still lands on the right number within a second
      var iv = setInterval(function () {
        var k = Math.min(1, (Date.now() - t0) / 900);
        n.textContent = Math.round(t * k);
        if (k === 1) clearInterval(iv);
      }, 30);
    });
  });
  // they're on the first screen, so they wait for the loader to clear before counting
  function count() {
    document.querySelectorAll("[data-n]").forEach(function (n) {
      io.observe(n);
    });
  }
  if (document.documentElement.classList.contains("loading"))
    document.addEventListener("portfolio:ready", count);
  else count();
  // mobile menu
  var mb = document.getElementById("menu"),
    nv = document.getElementById("nav");
  mb.addEventListener("click", function () {
    var o = nv.classList.toggle("open");
    mb.setAttribute("aria-expanded", o);
  });
  nv.addEventListener("click", function (e) {
    if (e.target.tagName === "A") {
      nv.classList.remove("open");
      mb.setAttribute("aria-expanded", "false");
    }
  });
})();

// loading screen: a real 3D scene (perspective camera, Keplerian disk, gravitational lensing)
// drawn with plain canvas 2D so it runs on old phones; quality adapts to the device.
(function () {
  var L = document.getElementById("loader");
  if (!L) return;
  var cv = L.querySelector("canvas"),
    x = cv.getContext("2d", { alpha: false }),
    nm = L.querySelector(".lo-name"),
    pct = L.querySelector(".lo-pct"),
    de = document.documentElement,
    reduce = matchMedia("(prefers-reduced-motion:reduce)").matches,
    MOB = matchMedia("(pointer:coarse)").matches || innerWidth < 700,
    LOW = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 2,
    MIN = reduce ? 400 : 2200,
    MAX = 4000,
    OUT = reduce ? 1 : 1600,
    q = Math.min(devicePixelRatio || 1, MOB ? (LOW ? 1 : 1.5) : 1.25),
    t0 = performance.now(),
    fl = !(document.fonts && document.fonts.ready),
    p = 0,
    w = 0,
    fin = false,
    fs = 0,
    last = t0,
    lastTxt = 0,
    lastV = -1,
    nextWave = t0 + 400,
    mx = 0,
    my = 0,
    mxT = 0,
    myT = 0,
    W,
    H,
    nF = 0,
    sumF = 0,
    drops = 0,
    parts = [],
    stars = [],
    waves = [],
    comets = [],
    word = "Muhammad Tauha",
    glyphs = "01#*+=<>/\\",
    COLS = ["#c2410f", "#ff6a26", "#ff9a45", "#ffc47f", "#ffe2b8", "#fff6ea"],
    // camera state
    cX,
    cY,
    cZ,
    fX,
    fY,
    fZ,
    rX,
    rZ,
    uX,
    uY,
    uZ,
    Dc,
    F,
    hx,
    hy,
    Rsh,
    E2,
    // projection outputs
    oX,
    oY,
    oZ,
    oK,
    aX,
    aY,
    bX,
    bY,
    hasB;
  if (!fl)
    document.fonts.ready.then(function () {
      fl = true;
    });

  // pre-rendered glow sprite: no shadowBlur or per-frame gradients anywhere
  var glow = document.createElement("canvas");
  glow.width = glow.height = 64;
  (function () {
    var g = glow.getContext("2d"),
      r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,238,210,1)");
    r.addColorStop(0.2, "rgba(255,165,75,.55)");
    r.addColorStop(0.55, "rgba(255,95,25,.12)");
    r.addColorStop(1, "rgba(255,80,20,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  })();
  function blob(px, py, s, a) {
    if (a <= 0.005) return;
    x.globalAlpha = a > 1 ? 1 : a;
    x.drawImage(glow, px - s, py - s, s * 2, s * 2);
  }

  function size() {
    W = innerWidth;
    H = innerHeight;
    cv.width = Math.round(W * q);
    cv.height = Math.round(H * q);
  }
  size();
  addEventListener("resize", size);
  L.addEventListener("pointermove", function (e) {
    mxT = (e.clientX / W) * 2 - 1;
    myT = (e.clientY / H) * 2 - 1;
  });
  // phones: tilt the device to look around (no permission prompt; silently ignored on iOS)
  addEventListener("deviceorientation", function (e) {
    if (e.gamma == null) return;
    mxT = Math.max(-1, Math.min(1, e.gamma / 30));
    myT = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
  });

  // ---- scene ----
  function np(init) {
    var r = init ? 1.65 + Math.pow(Math.random(), 1.3) * 5.4 : 5.8 + Math.random() * 1.4;
    return {
      a: Math.random() * 6.283,
      r: r,
      y: (Math.random() - 0.5) * 0.05 * r,
      s: 0.85 + Math.random() * 0.3,
    };
  }
  function ns() {
    var u = Math.random() * 2 - 1,
      t = Math.random() * 6.283,
      k = Math.sqrt(1 - u * u);
    return {
      x: k * Math.cos(t) * 90,
      y: u * 90,
      z: k * Math.sin(t) * 90,
      b: 0.25 + Math.random() * 0.75,
      px: -1,
      py: -1,
    };
  }
  function build() {
    var NP = LOW ? 200 : MOB ? 300 : 520,
      NS = LOW ? 140 : MOB ? 200 : 320,
      i;
    parts.length = 0;
    stars.length = 0;
    for (i = 0; i < NP; i++) parts.push(np(true));
    for (i = 0; i < NS; i++) stars.push(ns());
  }
  build();
  comets.push({ r: 3.4, a: 0, inc: 0.55, sp: 0.022, t: [] });
  comets.push({ r: 4.6, a: 2.6, inc: -0.4, sp: 0.014, t: [] });

  function camera(D, el, az) {
    var ce = Math.cos(el);
    Dc = D;
    cX = D * ce * Math.sin(az);
    cY = D * Math.sin(el);
    cZ = -D * ce * Math.cos(az);
    fX = -cX / D;
    fY = -cY / D;
    fZ = -cZ / D;
    var n = Math.sqrt(fX * fX + fZ * fZ) || 1;
    rX = -fZ / n;
    rZ = fX / n;
    uX = -rZ * fY;
    uY = rZ * fX - rX * fZ;
    uZ = rX * fY;
  }
  // project a world point; sets oX/oY (screen), oZ (depth), oK (how far behind the hole, 0..1)
  function proj(px, py, pz) {
    var vx = px - cX,
      vy = py - cY,
      vz = pz - cZ,
      zc = vx * fX + vy * fY + vz * fZ;
    if (zc < 0.25) return false;
    var s = F / zc;
    oX = hx + (vx * rX + vz * rZ) * s;
    oY = hy - (vx * uX + vy * uY + vz * uZ) * s;
    oZ = zc;
    oK = (zc - Dc) * 0.5 + 0.5;
    oK = oK < 0 ? 0 : oK > 1 ? 1 : oK;
    return true;
  }
  // thin-lens gravitational lensing around the hole: primary image (aX,aY), secondary (bX,bY)
  function lens(k) {
    var dx = oX - hx,
      dy = oY - hy,
      d = Math.sqrt(dx * dx + dy * dy) + 0.001,
      e = E2 * k,
      t = Math.sqrt(d * d + 4 * e),
      m = (d + t) / (2 * d);
    aX = hx + dx * m;
    aY = hy + dy * m;
    hasB = k > 0.45 && d < Math.sqrt(E2) * 4;
    if (hasB) {
      m = (t - d) / (2 * d);
      bX = hx - dx * m;
      bY = hy - dy * m;
    }
  }

  function label(v) {
    return v < 30
      ? "Approaching the singularity"
      : v < 60
        ? "Entering orbit"
        : v < 90
          ? "Bending spacetime"
          : "Crossing the event horizon";
  }
  function startFinish(now) {
    fin = true;
    fs = now;
    L.classList.add("go");
    de.classList.remove("loading");
    de.classList.add("ready");
    nm.textContent = word;
    pct.innerHTML = '<span class="lo-n">100</span><span class="lo-m">Welcome</span>';
    waves.push({ t: now, big: true });
    document.dispatchEvent(new Event("portfolio:ready"));
  }

  var back = [],
    front = [],
    sec = [];
  for (var bi = 0; bi < 6; bi++) {
    back.push(null);
    front.push(null);
    sec.push(null);
  }
  function strokeSet(set, a, lw) {
    for (var k = 0; k < 6; k++) {
      x.globalAlpha = a * (0.4 + k * 0.12);
      x.strokeStyle = COLS[k];
      x.lineWidth = lw * (0.75 + k * 0.18);
      x.stroke(set[k]);
    }
  }
  // a circle lying in the disk plane, projected and lensed
  function planeRing(R, segs, path) {
    var first = true;
    for (var i = 0; i <= segs; i++) {
      var an = (i / segs) * 6.283;
      if (!proj(Math.cos(an) * R, 0, Math.sin(an) * R)) {
        first = true;
        continue;
      }
      lens(oK);
      if (first) path.moveTo(aX, aY);
      else path.lineTo(aX, aY);
      first = false;
    }
  }

  // a gas band of the disk, split into the half behind the hole (lensed over and under it)
  // and the half in front of it
  var BANDS = [
    [1.75, "#fff3e0", 1.0, 2.2],
    [2.2, "#ffd59c", 0.85, 3],
    [2.9, "#ffae5c", 0.65, 4.2],
    [3.8, "#ff8538", 0.45, 5.5],
    [5.0, "#e0561c", 0.3, 7],
  ];
  function band(R, segs, pb, pf, ps) {
    var lb = false,
      lf = false,
      ls = false;
    for (var i = 0; i <= segs; i++) {
      var an = (i / segs) * 6.283;
      if (!proj(Math.cos(an) * R, 0, Math.sin(an) * R)) {
        lb = lf = ls = false;
        continue;
      }
      var bk = oK > 0.5;
      lens(oK);
      if (bk) {
        if (lb) pb.lineTo(aX, aY);
        else pb.moveTo(aX, aY);
        lb = true;
        lf = false;
        if (hasB) {
          if (ls) ps.lineTo(bX, bY);
          else ps.moveTo(bX, bY);
          ls = true;
        } else ls = false;
      } else {
        if (lf) pf.lineTo(aX, aY);
        else pf.moveTo(aX, aY);
        lf = true;
        lb = ls = false;
      }
    }
  }
  function draw(now, dt) {
    var m = Math.min(W, H),
      pe = p * p * (3 - 2 * p),
      dive = w * w,
      tt = (now - t0) * 0.001,
      D = (34 - 18 * pe) * (1 - dive) + 1.35 * dive,
      el = (1.0 - 0.74 * pe) * (1 - w) + 0.06 * w + my * 0.12,
      az = tt * 0.12 + mx * 0.35,
      j,
      o,
      k;
    F = m * (MOB ? 1.05 : 0.95);
    hx = W / 2;
    hy = H * 0.44;
    camera(D, el, az);
    Rsh = Math.max(0, F / D);
    E2 = Rsh * Rsh * 1.2;

    x.setTransform(q, 0, 0, q, 0, 0);
    x.globalCompositeOperation = "source-over";
    x.globalAlpha = 1;
    x.fillStyle = "#000";
    x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = "lighter";
    blob(hx, hy, m * 0.75, 0.06 + 0.12 * pe);

    // 3D starfield, lensed; streaks from last frame's position while diving
    var stP = new Path2D(),
      stS = new Path2D();
    for (j = 0; j < stars.length; j++) {
      o = stars[j];
      if (!proj(o.x, o.y, o.z)) {
        o.px = -1;
        continue;
      }
      lens(1);
      var sz = o.b * (MOB ? 1.6 : 1.4);
      if (w > 0.03 && o.px >= 0) {
        stS.moveTo(o.px, o.py);
        stS.lineTo(aX, aY);
      } else if (o.b > 0.55) stP.rect(aX, aY, sz, sz);
      else stS.rect(aX, aY, sz * 0.8, sz * 0.8);
      o.px = aX;
      o.py = aY;
    }
    x.fillStyle = x.strokeStyle = "#dfe6ff";
    x.lineWidth = 1;
    x.globalAlpha = 0.9;
    x.fill(stP);
    x.globalAlpha = 0.5;
    if (w > 0.03) x.stroke(stS);
    else x.fill(stS);

    // accretion disk particles: Keplerian orbits in 3D, Doppler-beamed, lensed when behind the hole
    for (k = 0; k < 6; k++) {
      back[k] = new Path2D();
      front[k] = new Path2D();
      sec[k] = new Path2D();
    }
    var spin = 1 + w * 3,
      fall = 0.004 + 0.012 * p + dive * 0.12;
    for (j = 0; j < parts.length; j++) {
      o = parts[j];
      var om = 0.05 * o.s * Math.pow(2 / o.r, 1.5);
      o.a += om * dt * spin;
      o.r -= fall * o.s * dt * (1 + 2 / o.r);
      if (o.r < 1.55) parts[j] = o = np(false);
      var ca = Math.cos(o.a),
        sa = Math.sin(o.a);
      if (!proj(ca * o.r, o.y, sa * o.r)) continue;
      var kk = oK,
        g = sa * fX - ca * fZ,
        heat = 1 - (o.r - 1.6) / 5.4,
        b = (heat * 4.2 + g * 1.4 + 0.5) | 0;
      b = b < 0 ? 0 : b > 5 ? 5 : b;
      lens(kk);
      var x1 = aX,
        y1 = aY,
        sb = hasB,
        s1 = bX,
        t1 = bY,
        ta = o.a - om * (5 + 14 * w) * spin;
      if (!proj(Math.cos(ta) * o.r, o.y, Math.sin(ta) * o.r)) continue;
      lens(kk);
      var set = kk > 0.5 ? back : front;
      set[b].moveTo(x1, y1);
      set[b].lineTo(aX, aY);
      if (sb && hasB) {
        sec[b].moveTo(s1, t1);
        sec[b].lineTo(bX, bY);
      }
    }
    var da = (0.3 + 0.7 * pe) * (1 - Math.max(0, w - 0.6) * 2.5),
      lw = Math.max(0.7, Math.min(3.2, Rsh * 0.05));
    var bandB = [],
      bandF = [],
      bandS = [],
      bs = MOB ? 48 : 72;
    for (k = 0; k < BANDS.length; k++) {
      bandB.push(new Path2D());
      bandF.push(new Path2D());
      bandS.push(new Path2D());
      band(BANDS[k][0], bs, bandB[k], bandF[k], bandS[k]);
    }
    function strokeBands(set, a, wm) {
      for (var k2 = BANDS.length - 1; k2 >= 0; k2--) {
        x.globalAlpha = a * BANDS[k2][2];
        x.strokeStyle = BANDS[k2][1];
        x.lineWidth = Math.max(1, Rsh * 0.06 * BANDS[k2][3] * wm);
        x.stroke(set[k2]);
      }
    }
    x.lineCap = "round";
    x.lineJoin = "round";
    strokeBands(bandB, da * 0.22, 1);
    strokeBands(bandS, da * 0.3, 0.45);
    strokeSet(back, da * 0.9, lw);
    strokeSet(sec, da * 0.6, lw * 0.7);

    // gravitational ripples and the final shockwave, travelling through the disk plane
    for (j = waves.length - 1; j >= 0; j--) {
      var wv = waves[j],
        age = (now - wv.t) / (wv.big ? 1200 : 1800);
      if (age >= 1) {
        waves.splice(j, 1);
        continue;
      }
      var wp = new Path2D();
      planeRing(1.8 + (1 - Math.pow(1 - age, 3)) * (wv.big ? 40 : 9), 56, wp);
      x.globalAlpha = (1 - age) * (wv.big ? 0.9 : 0.3 * pe);
      x.strokeStyle = "#ffc98f";
      x.lineWidth = wv.big ? 2 + (1 - age) * 7 : 1 + (1 - age);
      x.stroke(wp);
    }

    // shadow, glow and photon ring
    blob(hx, hy, Rsh * 3.6, (0.35 + 0.5 * pe) * (1 - dive));
    x.globalCompositeOperation = "source-over";
    x.globalAlpha = 1;
    x.fillStyle = "#000";
    x.beginPath();
    x.arc(hx, hy, Rsh, 0, 6.283);
    x.fill();
    x.globalCompositeOperation = "lighter";
    x.globalAlpha = (0.35 + 0.65 * pe) * (1 - dive);
    x.strokeStyle = "#fff1dc";
    x.lineWidth = Math.max(1, Rsh * 0.025);
    x.beginPath();
    x.arc(hx, hy, Rsh * 1.04, 0, 6.283);
    x.stroke();
    strokeBands(bandF, da * 0.22, 1);
    strokeSet(front, da, lw);

    // comets on inclined 3D orbits with trails that bend around the hole
    for (j = 0; j < comets.length; j++) {
      var c = comets[j],
        si = Math.sin(c.inc),
        co = Math.cos(c.inc);
      c.a += c.sp * dt * spin;
      var cx3 = Math.cos(c.a) * c.r,
        cz3 = Math.sin(c.a) * c.r;
      c.t.push([cx3, cz3 * si, cz3 * co]);
      if (c.t.length > 22) c.t.shift();
      var tp = new Path2D(),
        f2 = true;
      for (k = 0; k < c.t.length; k++) {
        if (!proj(c.t[k][0], c.t[k][1], c.t[k][2])) continue;
        lens(oK);
        if (f2) tp.moveTo(aX, aY);
        else tp.lineTo(aX, aY);
        f2 = false;
      }
      x.globalAlpha = 0.55 * pe * (1 - dive);
      x.strokeStyle = "#ffd29a";
      x.lineWidth = 1.5;
      x.stroke(tp);
      if (!f2) blob(aX, aY, 10 + Rsh * 0.12, 0.9 * pe * (1 - dive));
    }

    // progress: a ring of ticks lying in the disk plane, lit as loading advances
    var hud = Math.max(0, 1 - w * 2.5);
    if (hud > 0) {
      var lit = new Path2D(),
        dim = new Path2D(),
        N = 72,
        rot = tt * 0.08,
        head = -1;
      for (k = 0; k < N; k++) {
        var an = rot + (k / N) * 6.283,
          r2 = k % 6 === 0 ? 9.7 : 9.35,
          on = k / N < p,
          pa = on ? lit : dim;
        if (!proj(Math.cos(an) * 9, 0, Math.sin(an) * 9)) continue;
        lens(oK);
        var ax0 = aX,
          ay0 = aY;
        if (!proj(Math.cos(an) * r2, 0, Math.sin(an) * r2)) continue;
        lens(oK);
        pa.moveTo(ax0, ay0);
        pa.lineTo(aX, aY);
        if (on) head = k;
      }
      x.lineCap = "butt";
      x.lineWidth = MOB ? 1.6 : 1.4;
      x.globalAlpha = 0.18 * hud;
      x.strokeStyle = "#ffffff";
      x.stroke(dim);
      x.globalAlpha = 0.95 * hud;
      x.strokeStyle = "#ffb26b";
      x.stroke(lit);
      if (head >= 0) {
        var ha = rot + (head / N) * 6.283;
        if (proj(Math.cos(ha) * 9.5, 0, Math.sin(ha) * 9.5)) {
          lens(oK);
          blob(aX, aY, 16, 0.9 * hud);
        }
      }
      var orb = new Path2D();
      planeRing(11, 64, orb);
      x.globalAlpha = 0.12 * hud;
      x.strokeStyle = "#ffd9a8";
      x.lineWidth = 1;
      x.stroke(orb);
    }

    // white-hot flash as we cross the horizon
    if (w > 0) blob(hx, hy, m * 0.6 + Rsh, Math.sin(Math.min(1, w * 1.2) * 3.1416) * 0.85);
    x.globalAlpha = 1;
  }

  function frame(now) {
    var gap = now - last,
      dt = Math.min(2.5, gap / 16.7);
    // if the browser stalls (e.g. compiling shaders), resume where we were instead of skipping
    if (gap > 250 && !fin) t0 += gap - 16;
    last = now;
    // adaptive quality: if this device is slow, lower the resolution and particle count
    if (gap < 250 && drops < 2 && !fin) {
      nF++;
      sumF += gap;
      if (nF === 24) {
        if (sumF / nF > 21) {
          q = Math.max(0.55, q * 0.7);
          size();
          parts.length = Math.round(parts.length * 0.65);
          stars.length = Math.round(stars.length * 0.7);
          drops++;
        }
        nF = 0;
        sumF = 0;
      }
    }
    mx += (mxT - mx) * 0.04 * dt;
    my += (myT - my) * 0.04 * dt;
    if (!fin) {
      var el = now - t0,
        tgt = Math.min(el / MIN, 1);
      tgt = 0.5 - 0.5 * Math.cos(tgt * Math.PI);
      if (!fl && el < MAX) tgt = Math.min(tgt, 0.9);
      p += (tgt - p) * Math.min(1, 0.2 * dt);
      if (now > nextWave) {
        waves.push({ t: now });
        nextWave = now + 1100 - p * 450;
      }
      var v = Math.round(p * 100);
      if (now - lastTxt > 80) {
        lastTxt = now;
        var kk2 = Math.floor(p * word.length * 1.15),
          s = "";
        for (var c = 0; c < word.length; c++)
          s += c < kk2 || word[c] === " " ? word[c] : glyphs[(Math.random() * glyphs.length) | 0];
        nm.textContent = s;
      }
      if (v !== lastV) {
        lastV = v;
        pct.innerHTML =
          '<span class="lo-n">' + v + '</span><span class="lo-m">' + label(v) + "</span>";
      }
      if (p > 0.985 && tgt >= 1) startFinish(now);
    } else {
      var kk = Math.min(1, (now - fs) / OUT),
        ke = kk < 0.5 ? 4 * kk * kk * kk : 1 - Math.pow(-2 * kk + 2, 3) / 2;
      w = ke;
      var rv = Math.max(0, ke - 0.25) / 0.75,
        r = Math.pow(rv, 1.4) * (Math.hypot(W, H) / 2 + 60),
        mk = "radial-gradient(circle at 50% 44%, transparent " + r + "px, #000 " + (r + 40) + "px)";
      L.style.webkitMaskImage = mk;
      L.style.maskImage = mk;
      L.style.opacity = kk > 0.85 ? 1 - (kk - 0.85) / 0.15 : 1;
      if (kk >= 1) return L.remove();
    }
    draw(now, dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  setTimeout(function () {
    if (!fin) startFinish(performance.now());
  }, MAX + 2000);
})();

// transition to the Astra page: a black hole opens at the link and swallows the screen
(function () {
  var going = false;
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="astra.html"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
      return;
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    e.preventDefault();
    if (going) return;
    going = true;
    var r = a.getBoundingClientRect(),
      m = document.querySelector("main"),
      b = m.getBoundingClientRect(),
      x = r.left + r.width / 2,
      y = r.top + r.height / 2,
      d = document.createElement("div");
    d.className = "dive";
    d.style.left = x + "px";
    d.style.top = y + "px";
    m.style.transformOrigin = x - b.left + "px " + (y - b.top) + "px";
    document.body.appendChild(d);
    document.documentElement.classList.add("dive-pull");
    setTimeout(function () {
      location.href = a.href;
    }, 760);
  });
  // coming back with the browser's Back button: clear the overlay
  addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    going = false;
    document.documentElement.classList.remove("dive-pull");
    var d = document.querySelector(".dive");
    if (d) d.remove();
  });
})();
