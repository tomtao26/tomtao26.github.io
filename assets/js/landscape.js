// The mesh and the descent use the same height function on [-1, 1]^2.
(() => {
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = 670, H = 409, radius = 15;
  const mesh = document.createElement('canvas');
  const g = mesh.getContext('2d');
  const clamp = v => Math.max(-1, Math.min(1, v));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hills = [
    [-.65,.13,1.06,.38], [.23,-.59,.71,.37], [-.59,-.69,.29,.27],
    [.20,.26,-.22,.43], [.7,.48,.10,.32], [-.35,.81,.18,.28],
    [.81,-.18,-.19,.28]
  ];
  let bumps = hills, faces = [], route = [], progress = 1, frame;
  let scale, offset, stretch, compact;

  function height(u, v) {
    let h = .082*(u*u+v*v) + .075*Math.sin(5*u+2*v)*Math.cos(4*v);
    for (const [x,y,a,r] of bumps) {
      h += a * Math.exp(-((u-x)**2+(v-y)**2)/(r*r));
    }
    return h;
  }
  function gradient(u,v) {
    const d = .0001;
    return [
      (height(u+d,v)-height(u-d,v))/(2*d),
      (height(u,v+d)-height(u,v-d))/(2*d)
    ];
  }
  // Orthographic camera. Positive z points towards the viewer. All three
  // projected coordinates use the same units so a sphere stays spherical.
  const A = 178, B = 132, L = Math.hypot(A,B), N = 52;
  let sin, cos, vertical, grid, depth;
  function project(u,v,h) {
    const front = B*u+A*v;
    return {u,v,h, x:335+A*u-B*v, y:offset+front*sin-h*vertical*cos,
      z:front*cos+h*vertical*sin};
  }
  function point(u,v) {
    // Contact lies on the same two triangles per cell as the depth buffer.
    const x=(u+1)*N/2, y=(v+1)*N/2;
    const i=Math.min(N-1,Math.floor(x)), j=Math.min(N-1,Math.floor(y));
    const a=x-i, b=y-j;
    const other = a>b ? grid[i+1][j] : grid[i][j+1];
    const h = grid[i][j].h*(1-Math.max(a,b)) + other.h*Math.abs(a-b) +
      grid[i+1][j+1].h*Math.min(a,b);
    return project(u,v,h);
  }
  function build() {
    grid = Array.from({length:N+1}, (_,i) =>
      Array.from({length:N+1}, (_,j) => {
        const u=2*i/N-1, v=2*j/N-1;
        return {u,v,h:height(u,v)};
      }));
    const ys = grid.flat().map(p => .54*(B*p.u+A*p.v)-181*p.h);
    const low = Math.min(...ys);
    stretch = Math.min(1.5,318/(Math.max(...ys)-low));
    offset = 47 - stretch*low;
    sin = .54*stretch;
    cos = Math.sqrt(1-sin*sin);
    vertical = 181*stretch/cos;
    grid = grid.map(row=>row.map(p=>project(p.u,p.v,p.h)));

    faces = [];
    for (let i=0;i<N;i++) for (let j=0;j<N;j++) {
      const corners = [grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1]];
      const poly = new Path2D();
      corners.forEach(p => poly.lineTo(p.x,p.y));
      poly.closePath();
      const [a,b] = gradient(corners[0].u+1/N,corners[0].v+1/N);
      const shade = Math.max(0, (.34-.40*a+.29*b)/Math.hypot(1,a,b));
      faces.push({poly,corners,shade});
    }
  }
  // Cache the nearest triangle at each pixel. Rebuilt only for a new mesh
  // or resolution. The same depths also let us pick the point under a click.
  function rasterize(a,b,c) {
    const dx=b.x-a.x, dy=b.y-a.y, ex=c.x-a.x, ey=c.y-a.y;
    const det=dx*ey-dy*ex;
    if (Math.abs(det)<1e-8) return;
    const x0=Math.floor(scale*Math.min(a.x,b.x,c.x));
    const x1=Math.ceil(scale*Math.max(a.x,b.x,c.x));
    const y0=Math.floor(scale*Math.min(a.y,b.y,c.y));
    const y1=Math.ceil(scale*Math.max(a.y,b.y,c.y));
    for (let y=y0; y<=y1; y++) for (let x=x0; x<=x1; x++) {
      const qx=(x+.5)/scale-a.x, qy=(y+.5)/scale-a.y;
      const u=(qx*ey-qy*ex)/det, v=(dx*qy-dy*qx)/det;
      if (u< -1e-8 || v< -1e-8 || u+v>1+1e-8) continue;
      const k=y*mesh.width+x;
      depth[k]=Math.max(depth[k],a.z+u*(b.z-a.z)+v*(c.z-a.z));
    }
  }
  function paintMesh() {
    depth = new Float32Array(mesh.width*mesh.height).fill(-Infinity);
    g.setTransform(scale,0,0,scale,0,0);
    g.clearRect(0,0,W,H);
    g.lineJoin = 'round';
    g.lineWidth = 0.88;
    g.strokeStyle = '#385da4';
    for (const {poly,shade,corners:[a,b,c,d]} of faces) {
      rasterize(a,b,c);
      rasterize(a,c,d);
      g.fillStyle = 'rgb('+[251-80*shade,253-57*shade,255-15*shade].join(',')+')';
      g.fill(poly);
      g.stroke(poly);
    }
  }
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [
    a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]
  ];
  const tilt = Math.PI/3;
  const initialBasis = [
    [Math.cos(tilt),Math.sin(tilt),0],
    [-Math.sin(tilt),Math.cos(tilt),0],
    [0,0,1]
  ];

  function pose(p,prev) {
    const [du,dv]=gradient(p.u,p.v);
    const nx=-du*vertical/L, ny=-dv*vertical/L;
    const k=1/Math.hypot(nx,ny,1), f=(B*nx+A*ny)/L;
    p.normal=[k*(A*nx-B*ny)/L,k*(f*sin-cos),k*(f*cos+sin)];
    const [x,y,z]=p.normal;
    p.center={x:p.x+radius*x,y:p.y+radius*y,z:p.z+radius*z};
    p.basis=prev ? prev.basis : initialBasis;
    if (!prev) return;

    // No-slip rotation uses the center's tangential travel divided by
    // the radius. Average the normals to follow the curvature of the hill.
    const normal=p.normal.map((v,i)=>v+prev.normal[i]);
    const delta=[p.center.x-prev.center.x,p.center.y-prev.center.y,p.center.z-prev.center.z];
    const axis=cross(normal,delta), length=Math.hypot(...axis);
    if (length<1e-9) return;
    const angle=length/(Math.hypot(...normal)*radius);
    const unit=axis.map(v=>v/length), c=Math.cos(angle), s=Math.sin(angle);
    // Rodrigues' rotation of the three texture axes in camera coordinates.
    p.basis=prev.basis.map(v=>{
      const turn=cross(unit,v), along=(1-c)*dot(unit,v);
      return v.map((component,i)=>c*component+s*turn[i]+along*unit[i]);
    });
  }
  function descend(u,v) {
    route = [point(u,v)];
    for (let i=0;i<500;i++) {
      const [a,b] = gradient(u,v);
      const step = .012 / Math.max(1, Math.hypot(a,b));
      const x = clamp(u-step*a), y = clamp(v-step*b);
      if (Math.hypot(x-u,y-v)<.00004) break;
      u=x; v=y;
      route.push(point(u,v));
    }
    // Use spatial distance for playback so very small final steps don't stall.
    let distance = 0;
    route.forEach((p,i) => {
      if (i) distance += Math.hypot(p.x-route[i-1].x,p.y-route[i-1].y,p.z-route[i-1].z);
      p.distance = distance;
      pose(p,route[i-1]);
    });
  }
  // Render small transparent patches at device resolution. Pixel centers
  // line up exactly with the mesh buffer even on fractional-DPR displays.
  // A browser may defer reading a drawImage source until the frame is
  // composited. Never overwrite the trail source with the ball's pixels.
  const trailBrush = document.createElement('canvas').getContext('2d');
  const ballBrush = document.createElement('canvas').getContext('2d');
  function patch(points,margin) {
    const xs=points.map(p=>p.x), ys=points.map(p=>p.y);
    const x=Math.floor((Math.min(...xs)-margin)*scale);
    const y=Math.floor((Math.min(...ys)-margin)*scale);
    const w=Math.ceil((Math.max(...xs)+margin)*scale)-x;
    const h=Math.ceil((Math.max(...ys)+margin)*scale)-y;
    return {x,y,w,h,image:ctx.createImageData(w,h)};
  }
  function composite(brush,{x,y,w,h,image}) {
    const layer=brush.canvas;
    if (layer.width<w) layer.width=Math.ceil(w/64)*64;
    if (layer.height<h) layer.height=Math.ceil(h/64)*64;
    brush.putImageData(image,0,0);
    ctx.save();
    ctx.resetTransform();
    ctx.drawImage(layer,0,0,w,h,x,y,w,h);
    ctx.restore();
  }
  function paintTrail(points) {
    if (points.length<2) return;
    const tile=patch(points,5), pixels=tile.image.data;
    // Treat dashes as paint on the terrain: only colour visible surface
    // points within the width of the path in 3D, never hills in front of it.
    for (let i=1;i<points.length;i++) {
      const a=points[i-1], b=points[i], r=3.7;
      const dx=b.x-a.x, dy=b.y-a.y, dz=b.z-a.z;
      const length2=dx*dx+dy*dy+dz*dz;
      const x0=Math.floor((Math.min(a.x,b.x)-r)*scale);
      const x1=Math.ceil((Math.max(a.x,b.x)+r)*scale);
      const y0=Math.floor((Math.min(a.y,b.y)-r)*scale);
      const y1=Math.ceil((Math.max(a.y,b.y)+r)*scale);
      for (let y=y0;y<=y1;y++) for (let x=x0;x<=x1;x++) {
        const z=depth[y*mesh.width+x];
        if (!Number.isFinite(z)) continue;
        const qx=(x+.5)/scale-a.x, qy=(y+.5)/scale-a.y, qz=z-a.z;
        const t=length2 ? Math.max(0,Math.min(1,(qx*dx+qy*dy+qz*dz)/length2)) : 0;
        const d2=(qx-t*dx)**2+(qy-t*dy)**2+(qz-t*dz)**2;
        if (d2>r*r) continue;
        const dash=(a.distance+t*(b.distance-a.distance))%14;
        const ink=d2+Math.max(0,Math.abs(dash-7)-3)**2<5.3;
        const k=4*((y-tile.y)*tile.w+x-tile.x);
        if (ink || !pixels[k+3]) {
          pixels[k]=ink?244:255;
          pixels[k+1]=ink?90:255;
          pixels[k+2]=ink?39:255;
          pixels[k+3]=255;
        }
      }
    }
    composite(trailBrush,tile);
  }
  function paintBall(p) {
    const r=radius, {center,basis}=p;
    const tile=patch([p,center],2*r), pixels=tile.image.data;
    let visible=false;
    for (let j=0;j<tile.h;j++) for (let i=0;i<tile.w;i++) {
      const x=tile.x+i, y=tile.y+j, n=4*(j*tile.w+i);
      if (x<0 || x>=mesh.width || y<0 || y>=mesh.height) continue;
      const X=(x+.5)/scale, Y=(y+.5)/scale, z=depth[y*mesh.width+x];
      const dx=(X-center.x)/r, dy=(Y-center.y)/r;
      const d=1-dx*dx-dy*dy;
      if (d>0 && center.z+r*Math.sqrt(d)>=z) {
        // A continuous ivory seam winds around the sphere. Sample it in
        // ball coordinates while keeping the light fixed in camera space.
        const dz=Math.sqrt(d), ray=[dx,dy,dz];
        const u=dot(basis[0],ray), v=dot(basis[1],ray), w=dot(basis[2],ray);
        const curve=w-u*u+v*v-.14*u;
        const gx=-2*u-.14, gy=2*v, radial=gx*u+gy*v+w;
        const slope=Math.sqrt(Math.max(.01,gx*gx+gy*gy+1-radial*radial));
        const edge=Math.abs(curve)/slope;
        const seam=(1+clamp((.115-edge)*r*scale*1.5*Math.max(.25,dz)))/2;
        const light=Math.max(0,-.42*dx-.58*dy+.69*dz);
        const spec=light**26;
        pixels[n]=179+95*light+seam*8;
        pixels[n+1]=47+75*light+seam*(111+24*light)+100*spec;
        pixels[n+2]=13+40*light+seam*(122+60*light)+125*spec;
        pixels[n+3]=255*Math.min(1,d*r*scale*.65);
        visible=true;
      } else {
        // Contact shadow falls on nearby surface points only.
        const d2=(X-p.x)**2+(Y-p.y)**2+(z-p.z)**2;
        if (d2<4*r*r) {
          pixels[n]=21;
          pixels[n+1]=40;
          pixels[n+2]=80;
          pixels[n+3]=105*Math.exp(-d2/(r*r));
        }
      }
    }
    composite(ballBrush,tile);
    return visible;
  }
  function draw(showStatus=true) {
    const ink='#244d92';
    ctx.clearRect(0,0,W,H);
    ctx.drawImage(mesh,0,0,mesh.width/scale,mesh.height/scale);
    ctx.lineCap = ctx.lineJoin = 'round';
    // Coordinate triad
    ctx.lineWidth=1.4;
    ctx.strokeStyle=ctx.fillStyle=ink;
    ctx.font='italic 19px Georgia';
    for (const [x,y,s] of [[44,15,'x'],[-33,21,'y'],[0,-47,'z']]) {
      ctx.save();
      ctx.translate(102,343);
      ctx.fillText(s,x+(x<0?-13:5),y+4);
      ctx.rotate(Math.atan2(y,x));
      const l=Math.hypot(x,y);
      ctx.stroke(new Path2D('M0 0H'+l+'l-6 -3m6 3-6 3'));
      ctx.restore();
    }
    const first=route[0], last=route[route.length-1];
    const travel=progress*last.distance;
    let pos=first;
    const points=[first];
    for (let i=1; i<route.length; i++) {
      const p=route[i];
      if (p.distance>travel) {
        const t=(travel-pos.distance)/(p.distance-pos.distance);
        const prev=pos;
        pos=point(prev.u+t*(p.u-prev.u), prev.v+t*(p.v-prev.v));
        pose(pos,prev);
        pos.distance=travel;
        break;
      }
      if (p.distance-points[points.length-1].distance>=1) points.push(p);
      pos=p;
    }
    if (pos!==points[points.length-1]) points.push(pos);
    paintTrail(points);
    const visible=paintBall(pos);
    if (!visible && progress===1 && showStatus) {
      ctx.fillStyle=ink;
      ctx.textAlign='center';
      ctx.font=(compact?'22':'16')+'px DM,sans-serif';
      ctx.fillText('The ball stopped behind the ridge', W/2,H-11);
      ctx.textAlign='start';
    }
  }
  function play() {
    cancelAnimationFrame(frame);
    const start = performance.now();
    const duration = Math.min(3200,520+8*route[route.length-1].distance);
    function step(now) {
      const t = reduced.matches ? 1 : Math.min(1,Math.max(0,(now-start)/duration));
      progress = t*t*(3-2*t);
      draw();
      if (t<1) frame=requestAnimationFrame(step);
    }
    frame=requestAnimationFrame(step);
  }
  function start(u,v) { descend(u,v); play(); }
  function resize() {
    compact = canvas.clientWidth < 490;
    scale = Math.min(2,Math.max(1.5,canvas.clientWidth/W*devicePixelRatio));
    canvas.width = mesh.width = Math.round(W*scale);
    canvas.height = mesh.height = Math.round(H*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    paintMesh();
    draw();
  }
  canvas.onclick = e => {
    const rect=canvas.getBoundingClientRect();
    const x=Math.floor((e.clientX-rect.left)*mesh.width/rect.width);
    const y=Math.floor((e.clientY-rect.top)*mesh.height/rect.height);
    const z=depth[y*mesh.width+x];
    if (!Number.isFinite(z)) return;
    const side=(x+.5)/scale-335;
    const front=((y+.5)/scale-offset)*sin+z*cos;
    start(clamp((A*side+B*front)/(L*L)),clamp((A*front-B*side)/(L*L)));
  };
  canvas.onkeydown = e => {
    if (e.key===' ' || e.key==='Enter') {
      e.preventDefault();
      start(Math.random()*1.6-.8,Math.random()*1.6-.8);
    }
  };
  document.querySelector('#replay').onclick=play;
  document.querySelector('#shuffle').onclick=() => {
    const jitter = size => size*(2*Math.random()-1);
    bumps=hills.map(([u,v,a,r])=>[u+jitter(.23),v+jitter(.21),a*(1+jitter(.32)),r*(1+jitter(.28))]);
    build();
    paintMesh();
    start(bumps[0][0]+.065,bumps[0][1]);
  };
  scale=1;
  build();
  descend(-.59,.12);
  canvas.hidden=false;
  document.querySelector('.scene-hint').hidden=false;
  document.querySelector('.still').hidden=true;
  document.querySelector('.scene-controls').hidden=false;
  progress=reduced.matches?1:0;
  resize();
  addEventListener('resize',resize);
  play();
})();
