// Betonilastaus 2.0: oma pieni 3D-piirtomoottori WebGL2:lla, ilman kirjastoja.
// Kaikki kappaleet piirretään kolmesta perusmuodosta: pyöristetty laatikko, lieriö ja tasotarra.
(function () {
  'use strict';

  const VALOJA = 6;
  const LUKUJA = 24; // liukulukuja yhtä kappaletta kohden

  // --- Matriisit: 12 lukua = x-, y- ja z-akseli sekä paikka ---
  const M = {
    paikka: (x, y, z) => [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z],
    kerro(a, b) {
      const u = new Array(12);
      for (let i = 0; i < 4; i++) {
        const x = b[i * 3],
          y = b[i * 3 + 1],
          z = b[i * 3 + 2];
        for (let r = 0; r < 3; r++) u[i * 3 + r] = a[r] * x + a[3 + r] * y + a[6 + r] * z + (i === 3 ? a[9 + r] : 0);
      }
      return u;
    },
    // Paikka, kierto pystyakselin ympäri, kallistukset ja skaalat.
    luo(x, y, z, ky = 0, kx = 0, kz = 0, s = 1, sx = 1, sy = 1, sz = 1) {
      const c1 = Math.cos(ky),
        s1 = Math.sin(ky),
        c2 = Math.cos(kx),
        s2 = Math.sin(kx),
        c3 = Math.cos(kz),
        s3 = Math.sin(kz);
      const a = s * sx,
        b = s * sy,
        c = s * sz;
      return [
        (c1 * c3 + s1 * s2 * s3) * a,
        c2 * s3 * a,
        (-s1 * c3 + c1 * s2 * s3) * a,
        (-c1 * s3 + s1 * s2 * c3) * b,
        c2 * c3 * b,
        (s1 * s3 + c1 * s2 * c3) * b,
        s1 * c2 * c,
        -s2 * c,
        c1 * c2 * c,
        x,
        y,
        z,
      ];
    },
    piste: (m, x, y, z) => [
      m[0] * x + m[3] * y + m[6] * z + m[9],
      m[1] * x + m[4] * y + m[7] * z + m[10],
      m[2] * x + m[5] * y + m[8] * z + m[11],
    ],
  };

  // sRGB-heksaväri lineaariseksi.
  function vari(heksa) {
    const n = parseInt(heksa.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.pow(v / 255, 2.2));
  }

  function kerro4(a, b) {
    const u = new Float32Array(16);
    for (let i = 0; i < 4; i++)
      for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) u[i * 4 + r] += a[k * 4 + r] * b[i * 4 + k];
    return u;
  }
  const erotus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const yksikko = (a) => {
    const p = Math.hypot(a[0], a[1], a[2]);
    return [a[0] / p, a[1] / p, a[2] / p];
  };
  const risti = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const piste = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function katse(silma, kohde) {
    const z = yksikko(erotus(silma, kohde)),
      x = yksikko(risti([0, 1, 0], z)),
      y = risti(z, x);
    return {
      m: new Float32Array([
        x[0],
        y[0],
        z[0],
        0,
        x[1],
        y[1],
        z[1],
        0,
        x[2],
        y[2],
        z[2],
        0,
        -piste(x, silma),
        -piste(y, silma),
        -piste(z, silma),
        1,
      ]),
      x,
      y,
      z,
    };
  }

  // --- Varjostimet ---
  const YHTEISET = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2DShadow;`;

  const KAPPALE_VS = `${YHTEISET}
  layout(location=0) in vec3 aKulma; layout(location=1) in vec3 aNormaali;
  layout(location=2) in vec3 iX; layout(location=3) in vec3 iY; layout(location=4) in vec3 iZ; layout(location=5) in vec3 iP;
  layout(location=6) in vec4 iKoko; layout(location=7) in vec4 iVari; layout(location=8) in vec4 iPinta;
  uniform mat4 uVP; uniform int uMuoto;
  out vec3 vMaailma; out vec3 vN; out vec3 vPaikallinen; out vec3 vPN; flat out vec4 vVari; flat out vec4 vPinta; flat out vec3 vKoko;
  void main(){
    vec3 p, n = aNormaali;
    if(uMuoto==0){ float r=min(iKoko.w, min(iKoko.x,min(iKoko.y,iKoko.z))*.5); p = aKulma*(iKoko.xyz*.5-r)+aNormaali*r; }
    else { float s = aKulma.y>0. ? iKoko.w : 1.; p = vec3(aKulma.x*iKoko.x*s, aKulma.y*.5*iKoko.y, aKulma.z*iKoko.z*s);
      if(abs(n.y)<.5) n = normalize(vec3(n.x, (1.-iKoko.w)*iKoko.x/iKoko.y, n.z)); }
    vec3 w = iX*p.x+iY*p.y+iZ*p.z+iP;
    vMaailma=w; vPaikallinen=p; vPN=n; vKoko=iKoko.xyz;
    vN = normalize(iX*n.x/dot(iX,iX)+iY*n.y/dot(iY,iY)+iZ*n.z/dot(iZ,iZ));
    vVari=iVari; vPinta=iPinta;
    gl_Position = uVP*vec4(w,1.);
  }`;

  const VALO = `
  uniform vec3 uSilma, uAurinko, uAurinkoVari, uTaivas, uMaa, uSumu; uniform vec2 uSumuRaja; uniform float uAika;
  uniform mat4 uVarjoVP; uniform sampler2DShadow uVarjo; uniform sampler2D uKohina; uniform float uVarjoTeksel;
  uniform vec4 uValoP[${VALOJA}]; uniform vec3 uValoV[${VALOJA}];
  float varjo(vec3 w, vec3 n){
    vec4 q = uVarjoVP*vec4(w+n*.06,1.); vec3 s = q.xyz*.5+.5;
    if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.) return 1.;
    float d = s.z-.0009, t = uVarjoTeksel*1.4, a = 0.;
    a += texture(uVarjo, vec3(s.xy+vec2(-.94,-.4)*t,d)); a += texture(uVarjo, vec3(s.xy+vec2(.94,-.77)*t,d));
    a += texture(uVarjo, vec3(s.xy+vec2(-.1,-.93)*t,d)); a += texture(uVarjo, vec3(s.xy+vec2(.34,.29)*t,d));
    a += texture(uVarjo, vec3(s.xy+vec2(-.6,.7)*t,d)); a += texture(uVarjo, vec3(s.xy+vec2(.6,.95)*t,d));
    return a/6.;
  }
  vec3 valaise(vec3 w, vec3 n, vec3 pohja, float karheus, float heijastus, float katve){
    vec3 v = normalize(uSilma-w);
    float kiilto = exp2(10.*(1.-karheus)+1.);
    float nl = max(dot(n,uAurinko),0.);
    float vj = nl>0. ? varjo(w,n) : 0.;
    vec3 h = normalize(v+uAurinko);
    vec3 suora = uAurinkoVari*nl*vj;
    vec3 peili = uAurinkoVari*vj*pow(max(dot(n,h),0.),kiilto)*(kiilto+2.)*.04*heijastus*step(0.001,nl);
    vec3 taso = mix(uMaa,uTaivas,n.y*.5+.5)*katve;
    vec3 haja = suora + taso;
    for(int i=0;i<${VALOJA};i++){
      vec3 l = uValoP[i].xyz-w; float e2 = dot(l,l); float r = uValoP[i].w;
      float vaim = max(1.-e2/(r*r),0.); if(vaim<=0.) continue;
      vaim = vaim*vaim/(1.+e2*.05); l = l/sqrt(e2);
      haja += uValoV[i]*vaim*max(dot(n,l)*.85+.15,0.);
      peili += uValoV[i]*vaim*pow(max(dot(n,normalize(v+l)),0.),kiilto)*(kiilto+2.)*.04*heijastus;
    }
    float reuna = pow(1.-max(dot(n,v),0.),4.);
    peili += uTaivas*reuna*heijastus*.9*katve;
    return pohja*haja + peili;
  }
  vec3 savyta(vec3 c, vec3 w){
    float d = smoothstep(uSumuRaja.x,uSumuRaja.y,-w.z);
    c = mix(c,uSumu,d*.86);
    c *= .74; c = (c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
    return pow(clamp(c,0.,1.),vec3(1./2.2));
  }`;

  // Pinnat: 0 maali, 1 betoni, 2 lumi, 3 aaltopelti, 4 pihamaa, 5 havu, 6 puu, 7 lasi, 8 tiililaatta, 9 huomioraidat
  const KAPPALE_FS = `${YHTEISET}
  in vec3 vMaailma; in vec3 vN; in vec3 vPaikallinen; in vec3 vPN; flat in vec4 vVari; flat in vec4 vPinta; flat in vec3 vKoko;
  layout(location=0) out vec4 ulos;
  ${VALO}
  void main(){
    vec3 n = normalize(vN), pn = abs(vPN), pohja = vVari.rgb; int laji = int(vPinta.y+.5);
    float karheus = vPinta.x, heij = .5, siemen = vPinta.w, katve = 1.;
    vec2 uv = pn.y>pn.x&&pn.y>pn.z ? vPaikallinen.xz : pn.x>pn.z ? vPaikallinen.zy : vPaikallinen.xy;
    vec4 k1 = texture(uKohina, uv*.31+siemen*.37), k2 = texture(uKohina, uv*1.3+siemen*.71);
    if(laji==1||laji==8){
      float laikku = k1.r*.65+k2.g*.35;
      if(laji==8){
        vec2 t = uv*vec2(3.2,6.4); t.x += mod(floor(t.y),2.)*.5; vec2 f = fract(t); vec2 id = floor(t);
        float sauma = smoothstep(0.,.07,f.x)*smoothstep(1.,.93,f.x)*smoothstep(0.,.13,f.y)*smoothstep(1.,.87,f.y);
        float s = texture(uKohina,id*.137+siemen).r;
        pohja = mix(vec3(.36,.34,.32), pohja*(.72+.6*s), sauma);
        n = normalize(n + (sauma<.5? vec3(0.,-.25,0.):vec3(0.)));
      }
      pohja *= .74+.52*laikku;
      float valuma = texture(uKohina, vec2(uv.x*1.1+siemen, uv.y*.06)).b;
      pohja *= 1.-.22*smoothstep(.52,.8,valuma)*step(pn.y,.5);
      float huokos = smoothstep(.80,.86,texture(uKohina,uv*2.7+siemen).a);
      pohja *= 1.-.5*huokos;
      n = normalize(n+vec3(k2.r-.5,0.,k2.g-.5)*.16);
      heij = .16;
    } else if(laji==2){ pohja *= .9+.16*k1.r; n = normalize(n+vec3(k2.r-.5,0.,k2.b-.5)*.3); heij=.25;
    } else if(laji==3){ float a = sin(uv.x*22.); n = normalize(n+vec3(a*.28,0.,0.)); pohja *= .9+.1*a; pohja *= .85+.3*k1.r; heij=.5;
    } else if(laji==4){
      vec2 m = vMaailma.xz;
      float a = texture(uKohina,m*.045).r*.6+texture(uKohina,m*.17).g*.3+texture(uKohina,m*.7).b*.1;
      float tie = smoothstep(1.4,.2,abs(m.y+9.7)-1.2);
      float ura = smoothstep(.30,.0,abs(abs(mod(m.x+3.2,6.4)-3.2)-1.35)-.12)*step(m.y,.6)*step(-10.,m.y);
      float ajo = max(tie*.8,ura);
      float lumi = smoothstep(.44,.60, a+.20-.36*ajo-.17*smoothstep(1.8,-1.,abs(m.y+4.)-3.4));
      vec3 asf = vec3(.035,.038,.046)*(.7+1.*texture(uKohina,m*1.9).a);
      float marka = smoothstep(.62,.40,a);
      pohja = mix(asf, vec3(.66,.73,.86)*(.86+.2*a), lumi);
      karheus = mix(mix(.62,.30,marka),.92,lumi); heij = mix(1.1,.16,lumi);
      vec4 kk = texture(uKohina,m*.9);
      n = normalize(vec3((kk.r-.5)*mix(.10,.5,lumi),1.,(kk.g-.5)*mix(.10,.5,lumi)));
    } else if(laji==5){ float o = texture(uKohina,vPaikallinen.xz*1.1+vPaikallinen.y).r; pohja *= .5+o; n = normalize(n+vec3(k2.r-.5,k2.g-.3,k2.b-.5)*1.3); heij=.1;
    } else if(laji==6){ pohja *= .7+.6*texture(uKohina,vec2(uv.x*.2,uv.y*3.)+siemen).r; heij=.12;
    } else if(laji==7){ heij=1.8; karheus=.12;
    } else if(laji==9){ pohja = mix(vec3(.012),pohja,step(.5,fract((uv.x+uv.y)*vPinta.w))); }
    if(vPinta.z>0.){
      float s = smoothstep(.40,.56,n.y*vPinta.z+(k1.r-.5)*.34*vPinta.z)*step(.3,n.y);
      pohja = mix(pohja,vec3(.70,.77,.89),s); karheus = mix(karheus,.9,s); heij = mix(heij,.2,s);
    }
    if(laji!=4) katve = mix(.55,1.,smoothstep(0.,1.1,vMaailma.y));
    vec3 c = valaise(vMaailma,n,pohja,karheus,heij,katve)+vVari.rgb*vVari.a;
    ulos = vec4(savyta(c,vMaailma), clamp(vVari.a*.35,0.,1.));
  }`;

  const VARJO_FS = `${YHTEISET}
  void main(){}`;

  const TARRA_VS = `${YHTEISET}
  layout(location=0) in vec2 aP;
  layout(location=2) in vec3 iX; layout(location=3) in vec3 iY; layout(location=4) in vec3 iZ; layout(location=5) in vec3 iP;
  layout(location=6) in vec4 iAla; layout(location=7) in vec4 iVari; layout(location=8) in vec4 iPinta;
  uniform mat4 uVP; out vec3 vMaailma; out vec3 vN; out vec2 vUV; flat out vec4 vVari; flat out vec4 vPinta;
  void main(){ vec3 w = iX*aP.x+iY*aP.y+iP; vMaailma=w; vN=normalize(iZ); vUV=iAla.xy+vec2(aP.x+.5,.5-aP.y)*iAla.zw; vVari=iVari; vPinta=iPinta; gl_Position=uVP*vec4(w,1.); }`;

  const TARRA_FS = `${YHTEISET}
  in vec3 vMaailma; in vec3 vN; in vec2 vUV; flat in vec4 vVari; flat in vec4 vPinta;
  layout(location=0) out vec4 ulos; uniform sampler2D uKartta; uniform bool uHehku;
  ${VALO}
  void main(){
    vec4 t = texture(uKartta,vUV); float a = t.a*vVari.a; if(a<.004) discard;
    vec3 c = t.a>0. ? pow(t.rgb/t.a,vec3(2.2))*vVari.rgb : vec3(0.);
    if(uHehku){ ulos = vec4(pow(c,vec3(1./2.2))*a, a*vPinta.x); return; }
    if(vPinta.x<.5) c = valaise(vMaailma,normalize(vN),c,.6,.2,1.);
    ulos = vec4(savyta(c,vMaailma)*a,a);
  }`;

  const LUMI_VS = `${YHTEISET}
  layout(location=0) in vec4 aS; uniform mat4 uVP; uniform float uAika, uKoko; uniform vec3 uKeski; out float vA;
  void main(){
    vec3 p = aS.xyz; float n = 1.1+aS.w*1.4;
    p.y = mod(p.y*14.-uAika*n,14.); p.x = mod(p.x*22.+uAika*.55+sin(uAika*.7+aS.w*40.)*.6-uKeski.x,22.)-11.+uKeski.x;
    p.z = p.z*38.-24.+cos(uAika*.5+aS.w*25.)*.5;
    gl_Position = uVP*vec4(p,1.); gl_PointSize = uKoko*(1.+aS.w*aS.w*3.4); vA = (.35+.5*aS.w)*smoothstep(0.,1.,p.y);
  }`;
  const LUMI_FS = `${YHTEISET}
  in float vA; uniform vec3 uVari; layout(location=0) out vec4 ulos;
  void main(){ float d = length(gl_PointCoord-.5)*2.; float a = smoothstep(1.,.25,d)*vA; ulos = vec4(uVari*a,a); }`;

  const RUUTU_VS = `${YHTEISET}
  out vec2 vUV; void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUV=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
  const TAIVAS_FS = `${YHTEISET}
  in vec2 vUV; uniform vec3 uYla, uAla; uniform float uRaja, uTahdet; layout(location=0) out vec4 ulos;
  float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
  void main(){ float t = clamp((vUV.y-uRaja)/(1.02-uRaja),0.,1.); vec3 c = mix(uAla,uYla,pow(t,.7));
    vec2 g = floor(vUV*vec2(90.,190.)); float s = step(.985,h(g))*uTahdet*h(g+3.)*t;
    ulos = vec4(pow(c,vec3(1./2.2))+s,0.); }`;
  const POIMI_FS = `${YHTEISET}
  in vec2 vUV; uniform sampler2D uKuva; uniform vec2 uT; layout(location=0) out vec4 ulos;
  vec3 p(vec2 o){ vec4 t = texture(uKuva,vUV+o*uT); return t.rgb*t.a; }
  void main(){ ulos = vec4((p(vec2(-1.))+p(vec2(1.,-1.))+p(vec2(-1.,1.))+p(vec2(1.)))*.25,1.); }`;
  const SUMENNA_FS = `${YHTEISET}
  in vec2 vUV; uniform sampler2D uKuva; uniform vec2 uT; layout(location=0) out vec4 ulos;
  void main(){ vec3 c = texture(uKuva,vUV).rgb*.227;
    c += (texture(uKuva,vUV+uT*1.385).rgb+texture(uKuva,vUV-uT*1.385).rgb)*.316;
    c += (texture(uKuva,vUV+uT*3.231).rgb+texture(uKuva,vUV-uT*3.231).rgb)*.0703; ulos = vec4(c,1.); }`;
  const KOOSTE_FS = `${YHTEISET}
  in vec2 vUV; uniform sampler2D uKuva, uHohto1, uHohto2; uniform float uAika, uHarmaa; uniform vec3 uValahdys; layout(location=0) out vec4 ulos;
  void main(){
    vec3 c = texture(uKuva,vUV).rgb;
    vec3 b = texture(uHohto1,vUV).rgb*.75+texture(uHohto2,vUV).rgb*1.25;
    c = 1.-(1.-c)*(1.-min(b,1.));
    c = mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.02-uHarmaa);
    c = mix(c, c*c*(3.-2.*c), .28);
    vec2 q = vUV-.5; float v = 1.-dot(q*vec2(.8,1.),q*vec2(.8,1.))*.85; c *= v;
    c += uValahdys*(.35+1.3*dot(q,q)*2.);
    c += (fract(sin(dot(gl_FragCoord.xy+fract(uAika)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.018;
    ulos = vec4(c,1.);
  }`;

  function luoOhjelma(gl, vs, fs) {
    const o = gl.createProgram();
    for (const [tyyppi, koodi] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const s = gl.createShader(tyyppi);
      gl.shaderSource(s, koodi);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error('Varjostin: ' + gl.getShaderInfoLog(s));
      gl.attachShader(o, s);
    }
    gl.linkProgram(o);
    if (!gl.getProgramParameter(o, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error('Ohjelma: ' + gl.getProgramInfoLog(o));
    const u = {};
    const n = gl.getProgramParameter(o, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) {
      const nimi = gl.getActiveUniform(o, i).name.replace('[0]', '');
      u[nimi] = gl.getUniformLocation(o, nimi);
    }
    return { o, u };
  }

  function laatikkoVerkko() {
    const p = [],
      ind = [];
    const askeleet = [
      [-1, -1],
      [-1, 0],
      [1, 0],
      [1, 1],
    ];
    for (let akseli = 0; akseli < 3; akseli++)
      for (const suunta of [-1, 1]) {
        const u = (akseli + 1) % 3,
          v = (akseli + 2) % 3,
          alku = p.length / 6;
        for (const [cu, nu] of askeleet)
          for (const [cv, nv] of askeleet) {
            const k = [0, 0, 0],
              n = [0, 0, 0];
            k[akseli] = suunta;
            k[u] = cu;
            k[v] = cv;
            n[akseli] = suunta;
            n[u] = nu;
            n[v] = nv;
            p.push(...k, ...yksikko(n));
          }
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3; j++) {
            const a = alku + i * 4 + j,
              b = a + 4;
            if (suunta > 0) ind.push(a, b, b + 1, a, b + 1, a + 1);
            else ind.push(a, b + 1, b, a, a + 1, b + 1);
          }
      }
    return { p: new Float32Array(p), ind: new Uint16Array(ind) };
  }

  function lierioVerkko(kulmia) {
    const p = [],
      ind = [];
    for (let i = 0; i <= kulmia; i++) {
      const a = (i / kulmia) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a);
      p.push(c, -1, s, c, 0, s, c, 1, s, c, 0, s);
      if (i < kulmia) {
        const b = i * 2;
        ind.push(b, b + 1, b + 3, b, b + 3, b + 2);
      }
    }
    for (const y of [-1, 1]) {
      const alku = p.length / 6;
      p.push(0, y, 0, 0, y, 0);
      for (let i = 0; i <= kulmia; i++) {
        const a = (i / kulmia) * Math.PI * 2;
        p.push(Math.cos(a), y, Math.sin(a), 0, y, 0);
      }
      for (let i = 1; i <= kulmia; i++)
        if (y > 0) ind.push(alku, alku + i + 1, alku + i);
        else ind.push(alku, alku + i, alku + i + 1);
    }
    return { p: new Float32Array(p), ind: new Uint16Array(ind) };
  }

  // Saumaton kohinakartta: neljä eri taajuista kanavaa.
  function kohinaKuva(n) {
    const data = new Uint8Array(n * n * 4);
    let s = 7;
    const arpa = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    const kanavat = [
      [4, 5],
      [8, 5],
      [16, 4],
      [64, 2],
    ];
    kanavat.forEach(([alku, oktaavit], k) => {
      const summa = new Float32Array(n * n);
      let osuus = 1,
        yht = 0;
      for (let o = 0, f = alku; o < oktaavit && f <= n; o++, f *= 2, osuus *= 0.55) {
        const ruudut = Float32Array.from({ length: f * f }, arpa);
        yht += osuus;
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            const fx = (x / n) * f,
              fy = (y / n) * f,
              x0 = Math.floor(fx),
              y0 = Math.floor(fy);
            let tx = fx - x0,
              ty = fy - y0;
            tx = tx * tx * (3 - 2 * tx);
            ty = ty * ty * (3 - 2 * ty);
            const x1 = (x0 + 1) % f,
              y1 = (y0 + 1) % f;
            const a = ruudut[y0 * f + x0],
              b = ruudut[y0 * f + x1],
              c = ruudut[y1 * f + x0],
              d = ruudut[y1 * f + x1];
            summa[y * n + x] += osuus * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
          }
      }
      for (let i = 0; i < n * n; i++)
        data[i * 4 + k] = Math.max(0, Math.min(255, ((summa[i] / yht - 0.5) * 1.5 + 0.5) * 255));
    });
    return data;
  }

  // Kasvava lista piirrettäviä kappaleita.
  function luoLista() {
    let d = new Float32Array(LUKUJA * 512),
      n = 0;
    return {
      tyhjenna() {
        n = 0;
      },
      get maara() {
        return n;
      },
      get data() {
        return d.subarray(0, n * LUKUJA);
      },
      lisaa(m, px, py, pz, a, b, c, e, v, hehku, q0, q1, q2, q3) {
        if ((n + 1) * LUKUJA > d.length) {
          const uusi = new Float32Array(d.length * 2);
          uusi.set(d);
          d = uusi;
        }
        const i = n * LUKUJA;
        for (let k = 0; k < 9; k++) d[i + k] = m[k];
        d[i + 9] = m[0] * px + m[3] * py + m[6] * pz + m[9];
        d[i + 10] = m[1] * px + m[4] * py + m[7] * pz + m[10];
        d[i + 11] = m[2] * px + m[5] * py + m[8] * pz + m[11];
        d[i + 12] = a;
        d[i + 13] = b;
        d[i + 14] = c;
        d[i + 15] = e;
        d[i + 16] = v[0];
        d[i + 17] = v[1];
        d[i + 18] = v[2];
        d[i + 19] = hehku;
        d[i + 20] = q0;
        d[i + 21] = q1;
        d[i + 22] = q2;
        d[i + 23] = q3;
        n += 1;
      },
    };
  }

  function luo(kangas, asetukset = {}) {
    const gl = kangas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: !!asetukset.sailyta,
    });
    if (!gl) return null;
    const varjoKoko = asetukset.varjoKoko || 2048;

    const kappale = luoOhjelma(gl, KAPPALE_VS, KAPPALE_FS);
    const varjoOhj = luoOhjelma(gl, KAPPALE_VS, VARJO_FS);
    const tarraOhj = luoOhjelma(gl, TARRA_VS, TARRA_FS);
    const lumiOhj = luoOhjelma(gl, LUMI_VS, LUMI_FS);
    const taivasOhj = luoOhjelma(gl, RUUTU_VS, TAIVAS_FS);
    const poimiOhj = luoOhjelma(gl, RUUTU_VS, POIMI_FS);
    const sumennaOhj = luoOhjelma(gl, RUUTU_VS, SUMENNA_FS);
    const koosteOhj = luoOhjelma(gl, RUUTU_VS, KOOSTE_FS);

    // Listat: liikkumattomat ladataan kerran, liikkuvat joka ruudulla.
    function luoEra(verkko, liikkuva) {
      const vao = gl.createVertexArray(),
        vb = gl.createBuffer(),
        ib = verkko.ind && gl.createBuffer(),
        eb = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, verkko.p, gl.STATIC_DRAW);
      if (verkko.ind) {
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, verkko.ind, gl.STATIC_DRAW);
      } else {
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, eb);
      [
        [2, 3, 0],
        [3, 3, 3],
        [4, 3, 6],
        [5, 3, 9],
        [6, 4, 12],
        [7, 4, 16],
        [8, 4, 20],
      ].forEach(([paikka, kpl, alku]) => {
        gl.enableVertexAttribArray(paikka);
        gl.vertexAttribPointer(paikka, kpl, gl.FLOAT, false, LUKUJA * 4, alku * 4);
        gl.vertexAttribDivisor(paikka, 1);
      });
      gl.bindVertexArray(null);
      const lista = luoLista();
      return {
        lista,
        lataa() {
          if (!lista.maara) return;
          gl.bindBuffer(gl.ARRAY_BUFFER, eb);
          gl.bufferData(gl.ARRAY_BUFFER, lista.data, liikkuva ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
        },
        piirra() {
          if (!lista.maara) return;
          gl.bindVertexArray(vao);
          if (verkko.ind) gl.drawElementsInstanced(gl.TRIANGLES, verkko.ind.length, gl.UNSIGNED_SHORT, 0, lista.maara);
          else gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lista.maara);
        },
      };
    }
    const lv = laatikkoVerkko(),
      cv = lierioVerkko(16),
      tv = { p: new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]) };
    const erat = {
      laatikko: [luoEra(lv, false), luoEra(lv, true)],
      lierio: [luoEra(cv, false), luoEra(cv, true)],
      tarra: [luoEra(tv, false), luoEra(tv, true)],
      hehku: [luoEra(tv, false), luoEra(tv, true)],
    };

    // Lumihiutaleet
    const lumiaKpl = asetukset.lumiaKpl || 420;
    const lumiVao = gl.createVertexArray();
    gl.bindVertexArray(lumiVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: lumiaKpl * 4 }, Math.random), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    function tekstuuri(leveys, korkeus, data, suodin, toisto) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, leveys, korkeus, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, suodin);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, toisto);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, toisto);
      return t;
    }
    const kohina = tekstuuri(256, 256, kohinaKuva(256), gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
    gl.generateMipmap(gl.TEXTURE_2D);
    const kartta = tekstuuri(2048, 2048, null, gl.LINEAR, gl.CLAMP_TO_EDGE);

    const varjoKuva = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, varjoKuva);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.DEPTH_COMPONENT24,
      varjoKoko,
      varjoKoko,
      0,
      gl.DEPTH_COMPONENT,
      gl.UNSIGNED_INT,
      null,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const varjoFb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, varjoFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, varjoKuva, 0);
    gl.drawBuffers([gl.NONE]);

    // Piirtopinnat luodaan uudelleen, kun koko muuttuu.
    let W = 0,
      H = 0,
      pinnat = null;
    function koko(w, h) {
      if (w === W && h === H) return;
      W = w;
      H = h;
      kangas.width = w;
      kangas.height = h;
      if (pinnat) {
        pinnat.rb.forEach((r) => gl.deleteRenderbuffer(r));
        pinnat.t.forEach((t) => gl.deleteTexture(t));
        pinnat.fb.forEach((f) => gl.deleteFramebuffer(f));
      }
      const naytteita = Math.min(asetukset.naytteita ?? 4, gl.getParameter(gl.MAX_SAMPLES));
      const rbV = gl.createRenderbuffer(),
        rbS = gl.createRenderbuffer(),
        fbM = gl.createFramebuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rbV);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, naytteita, gl.RGBA8, w, h);
      gl.bindRenderbuffer(gl.RENDERBUFFER, rbS);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, naytteita, gl.DEPTH_COMPONENT24, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbM);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rbV);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbS);
      const kohde = (jako) => {
        const a = Math.max(1, Math.round(w / jako)),
          b = Math.max(1, Math.round(h / jako));
        const t = tekstuuri(a, b, null, gl.LINEAR, gl.CLAMP_TO_EDGE),
          fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        return { t, fb, a, b };
      };
      const p = { fbM, kuva: kohde(1), a1: kohde(4), b1: kohde(4), a2: kohde(12), b2: kohde(12) };
      const kaikki = [p.kuva, p.a1, p.b1, p.a2, p.b2];
      pinnat = { ...p, rb: [rbV, rbS], t: kaikki.map((k) => k.t), fb: [fbM, ...kaikki.map((k) => k.fb)] };
    }

    function sido(yksikkoNro, t) {
      gl.activeTexture(gl.TEXTURE0 + yksikkoNro);
      gl.bindTexture(gl.TEXTURE_2D, t);
    }

    function valoArvot(ohj, y, kamera, varjoVP) {
      const u = ohj.u;
      gl.useProgram(ohj.o);
      gl.uniformMatrix4fv(u.uVP, false, kamera.vp);
      gl.uniform3fv(u.uSilma, kamera.silma);
      gl.uniform3fv(u.uAurinko, y.aurinko);
      gl.uniform3fv(u.uAurinkoVari, y.aurinkoVari);
      gl.uniform3fv(u.uTaivas, y.taivas);
      gl.uniform3fv(u.uMaa, y.maa);
      gl.uniform3fv(u.uSumu, y.sumu);
      gl.uniform2fv(u.uSumuRaja, y.sumuRaja);
      gl.uniformMatrix4fv(u.uVarjoVP, false, varjoVP);
      gl.uniform1f(u.uVarjoTeksel, 1 / varjoKoko);
      const p = new Float32Array(VALOJA * 4),
        v = new Float32Array(VALOJA * 3);
      for (let i = 0; i < VALOJA; i++) {
        const l = y.valot[i];
        if (l) {
          p.set(l.p, i * 4);
          p[i * 4 + 3] = l.r;
          v.set(l.v, i * 3);
        } else p[i * 4 + 3] = 0.001;
      }
      gl.uniform4fv(u.uValoP, p);
      gl.uniform3fv(u.uValoV, v);
      gl.uniform1i(u.uKohina, 0);
      gl.uniform1i(u.uVarjo, 1);
      if (u.uKartta) gl.uniform1i(u.uKartta, 2);
      sido(0, kohina);
      sido(1, varjoKuva);
      sido(2, kartta);
    }

    function piirraKappaleet(ohj) {
      gl.uniform1i(ohj.u.uMuoto, 0);
      erat.laatikko.forEach((e) => e.piirra());
      gl.uniform1i(ohj.u.uMuoto, 1);
      erat.lierio.forEach((e) => e.piirra());
    }

    function ruutu(ohj, kohde, syotteet, arvot) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, kohde ? kohde.fb : null);
      gl.viewport(0, 0, kohde ? kohde.a : W, kohde ? kohde.b : H);
      gl.useProgram(ohj.o);
      Object.entries(syotteet).forEach(([nimi, t], i) => {
        sido(i, t);
        gl.uniform1i(ohj.u[nimi], i);
      });
      arvot(ohj.u);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function piirra(kamera, y) {
      for (const lista of Object.values(erat)) lista[1].lataa();
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.colorMask(true, true, true, true);

      // 1. Varjokartta auringon suunnasta
      const kesk = [kamera.x, 0, -3.5],
        s = 17;
      const n = katse([kesk[0] + y.aurinko[0] * 40, y.aurinko[1] * 40, kesk[2] + y.aurinko[2] * 40], kesk);
      const orto = new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / 90, 0, 0, 0, -1, 1]);
      const varjoVP = kerro4(orto, n.m);
      gl.bindFramebuffer(gl.FRAMEBUFFER, varjoFb);
      gl.viewport(0, 0, varjoKoko, varjoKoko);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 3);
      gl.useProgram(varjoOhj.o);
      gl.uniformMatrix4fv(varjoOhj.u.uVP, false, varjoVP);
      piirraKappaleet(varjoOhj);
      gl.disable(gl.POLYGON_OFFSET_FILL);

      // 2. Taivas ja kappaleet
      gl.bindFramebuffer(gl.FRAMEBUFFER, pinnat.fbM);
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(lumiVao);
      gl.useProgram(taivasOhj.o);
      gl.uniform3fv(taivasOhj.u.uYla, y.taivasYla);
      gl.uniform3fv(taivasOhj.u.uAla, y.taivasAla);
      gl.uniform1f(taivasOhj.u.uRaja, y.horisontti);
      gl.uniform1f(taivasOhj.u.uTahdet, y.tahdet);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      valoArvot(kappale, y, kamera, varjoVP);
      piirraKappaleet(kappale);

      // 3. Tarrat, hehkut ja lumi
      gl.disable(gl.CULL_FACE);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-1, -2);
      valoArvot(tarraOhj, y, kamera, varjoVP);
      gl.uniform1i(tarraOhj.u.uHehku, 0);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      erat.tarra.forEach((e) => e.piirra());
      gl.uniform1i(tarraOhj.u.uHehku, 1);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE);
      erat.hehku.forEach((e) => e.piirra());
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.useProgram(lumiOhj.o);
      gl.uniformMatrix4fv(lumiOhj.u.uVP, false, kamera.vp);
      gl.uniform1f(lumiOhj.u.uAika, y.aika);
      gl.uniform1f(lumiOhj.u.uKoko, W / 200);
      gl.uniform3f(lumiOhj.u.uKeski, kamera.x, 0, 0);
      gl.uniform3fv(lumiOhj.u.uVari, y.lumiVari);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.bindVertexArray(lumiVao);
      gl.drawArrays(gl.POINTS, 0, lumiaKpl);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.disable(gl.DEPTH_TEST);

      // 4. Jälkikäsittely: hohto ja värimäärittely
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, pinnat.fbM);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, pinnat.kuva.fb);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      ruutu(poimiOhj, pinnat.a1, { uKuva: pinnat.kuva.t }, (u) => gl.uniform2f(u.uT, 1 / W, 1 / H));
      ruutu(sumennaOhj, pinnat.b1, { uKuva: pinnat.a1.t }, (u) => gl.uniform2f(u.uT, 1 / pinnat.a1.a, 0));
      ruutu(sumennaOhj, pinnat.a1, { uKuva: pinnat.b1.t }, (u) => gl.uniform2f(u.uT, 0, 1 / pinnat.a1.b));
      ruutu(sumennaOhj, pinnat.b2, { uKuva: pinnat.a1.t }, (u) => gl.uniform2f(u.uT, 1 / pinnat.a2.a, 0));
      ruutu(sumennaOhj, pinnat.a2, { uKuva: pinnat.b2.t }, (u) => gl.uniform2f(u.uT, 0, 1 / pinnat.a2.b));
      ruutu(koosteOhj, null, { uKuva: pinnat.kuva.t, uHohto1: pinnat.a1.t, uHohto2: pinnat.a2.t }, (u) => {
        gl.uniform1f(u.uAika, y.aika);
        gl.uniform1f(u.uHarmaa, y.harmaa || 0);
        gl.uniform3fv(u.uValahdys, y.valahdys || [0, 0, 0]);
      });
    }

    return {
      gl,
      koko,
      piirra,
      get leveys() {
        return W;
      },
      get korkeus() {
        return H;
      },
      aloita() {
        for (const l of Object.values(erat)) l[1].lista.tyhjenna();
      },
      // Liikkumattomat kappaleet: kutsu aloitaKiinteat, lisää kappaleet kiinteinä ja päätä lataaKiinteat.
      aloitaKiinteat() {
        for (const l of Object.values(erat)) l[0].lista.tyhjenna();
      },
      lataaKiinteat() {
        for (const l of Object.values(erat)) l[0].lataa();
      },
      laatikko(m, x, y, z, a, b, c, v, o = {}) {
        erat.laatikko[o.kiintea ? 0 : 1].lista.lisaa(
          m,
          x,
          y,
          z,
          a,
          b,
          c,
          o.r ?? 0.05,
          v,
          o.hehku || 0,
          o.karheus ?? 0.6,
          o.pinta || 0,
          o.lumi || 0,
          o.siemen || 0,
        );
      },
      lierio(m, x, y, z, sade, kork, v, o = {}) {
        erat.lierio[o.kiintea ? 0 : 1].lista.lisaa(
          m,
          x,
          y,
          z,
          sade,
          kork,
          o.sadeZ ?? sade,
          o.kapene ?? 1,
          v,
          o.hehku || 0,
          o.karheus ?? 0.6,
          o.pinta || 0,
          o.lumi || 0,
          o.siemen || 0,
        );
      },
      // Tarra: matriisin x- ja y-akseli määräävät leveyden ja korkeuden. ala = [u, v, leveys, korkeus].
      tarra(m, ala, v, a = 1, o = {}) {
        erat[o.hehku ? 'hehku' : 'tarra'][o.kiintea ? 0 : 1].lista.lisaa(
          m,
          0,
          0,
          0,
          ala[0],
          ala[1],
          ala[2],
          ala[3],
          v,
          a,
          o.hehku ? (o.hohto ?? 0.5) : o.valaisematon ? 1 : 0,
          0,
          0,
          0,
        );
      },
      kartalle(kuva, x, y) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, kartta);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, kuva);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      },
      // Kamera: leveys = näkyvä leveys maailman mitoissa kohteen kohdalla, siirtoY = kuvan pystysiirto (-1…1).
      kamera(silma, kohde, leveys, siirtoY = 0) {
        const k = katse(silma, kohde),
          d = Math.hypot(...erotus(silma, kohde)),
          f = (2 * d) / leveys,
          suhde = W / H;
        const l = 8,
          u = 160;
        const p = new Float32Array([
          f,
          0,
          0,
          0,
          0,
          f * suhde,
          0,
          0,
          0,
          -siirtoY,
          -(u + l) / (u - l),
          -1,
          0,
          0,
          (-2 * u * l) / (u - l),
          0,
        ]);
        const vp = kerro4(p, k.m);
        return {
          vp,
          silma,
          x: kohde[0],
          oikea: k.x,
          yla: k.y,
          eteen: k.z,
          // Maailman piste ruudun suhteellisiin koordinaatteihin (0…1, alkaen vasemmasta yläkulmasta).
          ruudulle(x, y, z) {
            const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
            return [
              ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w) * 0.5 + 0.5,
              0.5 - ((vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w) * 0.5,
            ];
          },
        };
      },
    };
  }

  window.Piirto = { luo, M, vari, yksikko };
})();
