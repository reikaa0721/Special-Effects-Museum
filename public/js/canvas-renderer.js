const TAU = Math.PI * 2;
const {sin, cos, sqrt, abs, floor, hypot} = Math;
const fract = x => x - floor(x);
const noise = (x, y = 0) => fract(sin(x * 12.9898 + y * 78.233) * 43758.5453);

function path(g, steps, point) {
  g.beginPath();
  for (let i = 0; i <= steps; i++) {
    const [x, y] = point(i / steps, i);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
}

function particleArt(g, mode, a, b, t, mx, my) {
  const count = mode === 'torus' ? floor(2400 + b * 5600) : 4400;
  const tilt = .83 + my * .28 + (mode === 'mobius' ? b * .35 : 0);
  const roll = -.33 + mx * .17;
  const c = cos(tilt), s = sin(tilt), cr = cos(roll), sr = sin(roll);
  for (let i = 0; i < count; i++) {
    const u = TAU * fract(i * .618033989), v = TAU * fract(i * .754877666);
    let x, y, z;
    if (mode === 'lissajous') {
      const ratio = 2 + floor(a * 5);
      const thickness = (.006 + b * .057) * sin(v);
      x = .82 * sin(u * ratio + t * .44 + mx) + thickness;
      y = .70 * sin(u * 3) + thickness;
      z = .40 * cos(u * (ratio + 1) + t * .36);
    } else {
      const twist = mode === 'mobius';
      const w = (v / TAU - .5) * (.17 + a * .62);
      const tube = (.112 + a * .135) * (.87 + .15 * cos(u * 3 + t * .5)) + sin(v * 2 + u * 3 - t * .5) * .056;
      const r = twist ? .69 + w * cos(u / 2) : .72 + .045 * cos(u * 3 + t * .7) + tube * cos(v);
      const spin = u + t * .12;
      x = r * cos(spin);
      y = r * sin(spin);
      z = twist ? w * sin(u / 2) : tube * sin(v) + .091 * sin(u * 3 + t * .55);
    }
    const yz = y * c - z * s;
    const depth = y * s + z * c;
    const perspective = 1 / (1.23 - depth * .37);
    let px = (x * cr - yz * sr) * perspective, py = (x * sr + yz * cr) * perspective;
    const dist = (px - mx) ** 2 + (py - my) ** 2;
    const repel = Math.exp(-dist * 9) * .22;
    px += (px - mx) * repel;
    py += (py - my) * repel;
    const bright = depth > .08 || i % 47 === 0;
    g.globalAlpha = bright ? .26 : .12;
    g.fillStyle = bright ? '#f0ebff' : mode === 'lissajous' ? '#46e2ba' : mode === 'mobius' ? '#d55dff' : '#5b7cff';
    const size = i % 47 === 0 ? .011 : .0048;
    g.fillRect(px, py, size, size);
  }
  g.globalAlpha = 1;
}

const art = {
  aurora(g, a, b, t, mx) {
    for (let i = 0; i < 115; i++) {
      g.strokeStyle = `hsla(${155 + i * .76},86%,63%,${(.016 + .05 * b) * (1 - i / 120)})`;
      path(g, 84, f => {
        const x = (f - .5) * 3.5;
        return [x, .23 * sin(x * 3 + t * .5 + mx) + .11 * sin(x * 7 - i * .04) + i * (.003 + a * .006) - .28];
      });
    }
  },
  prism(g, a, b, t, mx, my) {
    g.strokeStyle = '#7799ce';
    path(g, 3, (_, i) => [[0,-.59],[.56,.43],[-.56,.43],[0,-.59]][i]);
    const center = my * .26;
    g.strokeStyle = '#e4e9ff';
    g.lineWidth = .011 + b * .015;
    path(g, 1, f => [-2 + f * 1.84, -.38 + (center + .38) * f]);
    for (let i = 0; i < 24; i++) {
      g.lineWidth = .006 + b * .014;
      g.strokeStyle = `hsla(${i * 12 + 3 * sin(t)},95%,68%,.56)`;
      path(g, 1, f => [-.16 + f * 2.3, center + f * ((i / 23 - .5) * (.3 + a * 1.16) + mx * .15)]);
    }
  },
  caustics(g, a, b, t, mx, my) {
    g.strokeStyle = 'rgba(88,219,249,.30)';
    for (let ring = 0; ring < 22; ring++) {
      const r = ring * (.06 + b * .042);
      path(g, 160, f => {
        const v = f * TAU;
        const n = r + (.03 + a * .12) * sin(v * 6 + r * 9 - t) * sin(v * 5 - t * .64);
        return [cos(v) * n + mx * .36, sin(v) * n + my * .36];
      });
    }
  },
  interference(g, a, b, t, mx, my, active) {
    for (let i = 0; i < 30; i++) {
      const r = (i + fract(t * .49)) * (.034 + a * .065);
      for (let j = 0; j < 2; j++) {
        g.strokeStyle = `hsla(${j ? 308 : 235},88%,68%,${(.13 + b * .32) / (1 + i * .041)})`;
        g.beginPath();
        g.arc(j ? (active ? mx : .51) : -.51, j && active ? my : 0, r, 0, TAU);
        g.stroke();
      }
    }
  },
  ink(g, a, b, t, mx, my) {
    for (let j = 0; j < 97; j++) {
      const radius = .12 + j * .008;
      g.strokeStyle = `hsla(${14 + j * .44},80%,65%,${.045 + b * .12})`;
      path(g, 120, f => {
        const v = TAU * f;
        const r = radius + (.08 + a * .25) * sin(2 * v + t * .25 + j * .043) * cos(3 * v - t * .26 + j * .031);
        return [cos(v) * r + mx * .20, sin(v) * r + my * .20];
      });
    }
  },
  cells(g, a, b, t, mx, my, active, aspect) {
    const spacing = .39 - a * .235, cells = [];
    for (let y = -1.4; y < 1.5; y += spacing) {
      for (let x = -aspect - .3; x <= aspect + .3; x += spacing) {
        const phase = noise(x, y) * TAU;
        const d = .15 * Math.exp(-((x - mx) ** 2 + (y - my) ** 2) * 4);
        cells.push([x + spacing * .38 * cos(t * .6 + phase) + d * (x - mx), y + spacing * .38 * sin(t * .5 + phase) + d * (y - my), phase, x, y]);
      }
    }
    g.lineWidth = .002 + b * .008;
    for (const [x, y, phase, col, row] of cells) {
      let poly = [[x-spacing,y-spacing],[x+spacing,y-spacing],[x+spacing,y+spacing],[x-spacing,y+spacing]];
      for (const [qx, qy, , qc, qr] of cells) {
        if ((x === qx && y === qy) || abs(qc-col) > spacing*2.01 || abs(qr-row) > spacing*2.01) continue;
        const dx = qx - x, dy = qy - y, edge = (qx*qx + qy*qy - x*x - y*y) * .5;
        const clipped = [];
        for (let i = 0; i < poly.length; i++) {
          const p = poly[i], n = poly[(i + 1) % poly.length];
          const u = p[0]*dx + p[1]*dy - edge, v = n[0]*dx + n[1]*dy - edge;
          if (u <= 0) clipped.push(p);
          if ((u <= 0) !== (v <= 0)) clipped.push([p[0] + (n[0]-p[0])*u/(u-v), p[1] + (n[1]-p[1])*u/(u-v)]);
        }
        poly = clipped;
      }
      if (!poly.length) continue;
      g.fillStyle = `hsl(${77 + phase * 7},39%,${13 + phase * 2}%)`;
      g.strokeStyle = '#7f9c4c';
      g.beginPath();
      poly.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py));
      g.closePath();
      g.fill();
      g.stroke();
    }
  },
  magnetic(g, a, b, t, mx, my) {
    g.rotate(my * .7);
    const poles = .23 + a * .61;
    for (let i = -20; i <= 20; i++) {
      const y = i * (.025 + b * .032);
      g.strokeStyle = `hsla(${i < 0 ? 220 : 31},90%,67%,${.24 + .29 * abs(sin(t + i * .2))})`;
      path(g, 70, f => [(f - .5) * poles * 2.8, y * sin(f * Math.PI) * (1 + .1 * mx)]);
    }
  },
  waves(g, a, b, t, mx, my) {
    const spacing = .048 + (1 - b) * .063;
    for (let j = 0; j < 26; j++) {
      const depth = j * spacing;
      g.strokeStyle = `rgba(82,196,255,${.22 + j / 85})`;
      path(g, 95, f => {
        const x = (f - .5) * 3.7;
        const ripple = sin(hypot(x-mx, depth-my) * 21 - t * 3) * Math.exp(-hypot(x-mx, depth-my) * 3);
        const y = .2 + (a * .23 + .07) * sin(x * 7 + depth * 5 - t * 1.65) + ripple * .10;
        return [x * (.44 + depth * .55), (y + depth * .67 - .79)];
      });
    }
  },
  storm(g, a, b, t, mx, my) {
    for (let j = 0; j < 7; j++) {
      const flicker = floor(t * 4);
      g.strokeStyle = `rgba(171,179,255,${(.32 + b * .62) / (1 + j * .3)})`;
      g.lineWidth = j ? .005 : .014;
      path(g, 42, (f, i) => [(f - .5) * 3, (noise(i, flicker + j) - .5) * .22 + j * a * sin(f * 6 + j) * f * .36 + my * f * .54]);
    }
  },
  moire(g, a, b, t, mx) {
    g.lineWidth = .006;
    for (let layer = 0; layer < 2; layer++) {
      g.save();
      g.rotate(layer * (.08 + b * .48 + .044 * sin(t)));
      g.translate(layer * mx * .22, 0);
      g.strokeStyle = layer ? 'rgba(255,220,166,.63)' : 'rgba(127,119,218,.68)';
      const count = floor(29 + a * 48);
      for (let j = -count; j <= count; j++) {
        const x = j / count * 1.53;
        path(g, 66, f => [x + .022 * sin(f * 11), (f - .5) * 2 * sqrt(1 - (j / count) ** 2)]);
      }
      g.restore();
    }
  },
  origami(g, a, b, t, mx, my) {
    const angle = t * .4 + mx, tilt = .27 + my * .46;
    const vertices = [[.76,0,0],[-.76,0,0],[0,.76,0],[0,-.76,0],[0,0,.76],[0,0,-.76]].map(([x,y,z]) => {
      const px=x*cos(angle)+z*sin(angle), pz=-x*sin(angle)+z*cos(angle);
      return [px,y*cos(tilt)-pz*sin(tilt),y*sin(tilt)+pz*cos(tilt)];
    });
    const faces = [];
    for (let j=0;j<2;j++) for (let k=2;k<4;k++) for (let w=4;w<6;w++) faces.push([vertices[j],vertices[k],vertices[w]]);
    faces.sort((x, y) => x.reduce((s,p)=>s+p[2],0)-y.reduce((s,p)=>s+p[2],0));
    faces.forEach((face, i) => {
      g.fillStyle = `hsl(${13+i*2},69%,${20 + i * 5 + b * 18}%)`;
      g.strokeStyle = '#271f34';
      g.beginPath();
      const center = [0,1].map(k => face.reduce((s,p)=>s+p[k],0)/3);
      face.forEach(([x,y], j) => {
        const d = 1 - a * .19;
        const u=center[0]+(x-center[0])*d,v=center[1]+(y-center[1])*d;
        if (j) g.lineTo(u,v); else g.moveTo(u,v);
      });
      g.closePath();
      g.fill();
      g.stroke();
    });
  },
  ferro(g, a, b, t, mx, my, active) {
    const points = Array.from({length: 5}, (_, i) => {
      const phase = TAU * i / 5 + t * .31, r = .47 + .17 * cos(t + i);
      return [cos(phase)*r,sin(phase)*r];
    });
    if (active) points.push([mx,my]);
    const field = (x,y) => points.reduce((v,[px,py])=>v+(.022+a*.033)/Math.max(.005,(x-px)**2+(y-py)**2),0);
    const segments = Array.from({length:8},() => []);
    for (let y=-1.08;y<1.09;y+=.027) {
      let previous = field(-1.31,y);
      for (let x=-1.29;x<1.29;x+=.020) {
        const value = field(x,y);
        for (let i=0;i<segments.length;i++) {
          const threshold = .95 + i * .29;
          if ((previous>threshold)!==(value>threshold)) segments[i].push(x-.020*(value-threshold)/(value-previous),y);
        }
        previous = value;
      }
    }
    segments.forEach((line,i) => {
      g.strokeStyle = `rgba(157,182,255,${(.30+b*.64)/(1+i*.28)})`;
      g.lineWidth=.012-i*.0011;
      g.beginPath();
      for (let k=0;k<line.length;k+=2) {
        g.moveTo(line[k],line[k+1]);
        g.lineTo(line[k],line[k+1]+.031);
      }
      g.stroke();
    });
  },
  crystal(g, a, b, t, mx, my, active, aspect) {
    const r = .10 + a * .25;
    for (let j = -12; j < 13; j++) for (let i = -ceilAspect(aspect, r); i <= ceilAspect(aspect,r); i++) {
      const x = i * r + (j % 2) * r / 2, y = j * r * .8;
      const light=.42+.36*cos(noise(i,j)*TAU+t*.3+mx)+.1*my;
      g.fillStyle = `hsl(${178+noise(i+2,j)*56},${39+36*b}%,${16+51*light}%)`;
      g.beginPath();
      g.moveTo(x,y); g.lineTo(x+r,y); g.lineTo(x+r*.5,y+r*.8);
      g.closePath(); g.fill();
      g.fillStyle = `hsl(${198+noise(i,j+2)*50},45%,${13+37*light}%)`;
      g.beginPath();
      g.moveTo(x,y);g.lineTo(x-r*.5,y+r*.8);g.lineTo(x+r*.5,y+r*.8);
      g.closePath();g.fill();
    }
  },
  kaleidoscope(g, a, b, t, mx, my) {
    const sectors = 3 + floor(a * 11), folds = 2 + floor(b * 7);
    g.rotate(t * .17 + mx);
    for (let i = 0; i < sectors; i++) {
      g.rotate(TAU / sectors);
      for (let j = 0; j < folds; j++) {
        g.strokeStyle = `hsla(${234 + j * 12},90%,${64 + j * 3}%,.62)`;
        for (const reflect of [-1,1]) path(g, 50, f => {
          const r = .25 + f * .81, angle = reflect * (.17 + .17 * sin(f * 10 + j * .8 + t * .13) + my * .11);
          return [r * cos(angle) - j * .043, r * sin(angle)];
        });
      }
    }
  },
  warp(g, a, b, t, mx, my) {
    const levels = floor(25 + b * 38);
    for (let i = 0; i < levels; i++) {
      const d = (i / levels - .5) * 2.6;
      g.strokeStyle = `hsla(${156 + 22*sin(i*.2)},69%,62%,.45)`;
      path(g, 125, f => {
        const x=(f-.5)*3.8, r=hypot(x-mx,d-my);
        const warp=(.22+a*.39)*sin(x*2.8+d*3.3+t*.27+.9*cos(x*3.-d*4.3-t*.17));
        return [x+.13*sin(d*5+x*3),d+warp+.16*sin(r*12)*Math.exp(-r*2)];
      });
    }
  }
};

function ceilAspect(aspect, spacing) { return Math.ceil((aspect + spacing) / spacing); }

function fractal(g, buffer, id, a, b, t, mx, my, w, h, origin) {
  const bw = buffer.width, bh = buffer.height;
  const ctx = buffer.getContext('2d');
  const image = ctx.createImageData(bw, bh);
  const julia = id === 'julia';
  const scale = Math.min(bw * .96, bh);
  const zoom = julia ? 1.52 - a * 1.1 : 1 / 2 ** (2 + a * 12);
  const limit = floor(24 + b * (julia ? 52 : 74));
  for (let i = 0; i < bw * bh; i++) {
    const px = (2 * (i % bw) - bw * (1 + origin[0])) / scale, py = (bh * (1 - origin[1]) - 2 * floor(i / bw)) / scale;
    const cx = julia ? -.748 + .045 * sin(t * .39) + mx * .11 : -.743643887 + (px + mx * .48 + .11 * sin(t * .34)) * zoom;
    const cy = julia ? .17 + .039 * cos(t * .31) - my * .11 : .131825904 + (py - my * .48 + .11 * cos(t * .25)) * zoom;
    let x = julia ? px * zoom : 0, y = julia ? py * zoom : 0, n = 0;
    while (n < limit && x*x + y*y < 36) {
      const nx = x*x - y*y + cx;
      y = 2*x*y + cy;
      x = nx;
      n++;
    }
    const idx = i * 4, shade = n < limit ? Math.min(1,n/35) : 0;
    const band = .5 + .5*cos(n*.19-t*.2);
    image.data[idx] = 6 + shade*(82+151*band);
    image.data[idx+1] = 8 + shade*(34+74*band);
    image.data[idx+2] = 22 + shade*(julia ? 210-88*band : 97-51*band);
    image.data[idx+3] = 255;
  }
  ctx.putImageData(image,0,0);
  g.drawImage(buffer,0,0,w,h);
}

export function createCanvasRenderer(canvas) {
  const g = canvas.getContext('2d', {alpha:false});
  if (!g) return null;
  const buffer = document.createElement('canvas');
  let background, origin = [0,0];
  return {
    label: 'CANVAS 2D',
    resize(w, h, _cssHeight, nextOrigin) {
      origin = nextOrigin;
      canvas.width = w;
      canvas.height = h;
      buffer.width = Math.min(w, 170);
      buffer.height = Math.max(1, Math.round(buffer.width * h / w));
      background = g.createRadialGradient(w*.49,h*.49,h*.04,w*.5,h*.5,Math.max(w,h)*.66);
      background.addColorStop(0,'#151e46');
      background.addColorStop(1,'#050817');
    },
    draw(exhibit, time, params, pointer, active) {
      const w=canvas.width,h=canvas.height;
      const scale = Math.min(h,w*.96) / 2;
      const [a,b] = params;
      const mx = active * (pointer[0] - origin[0]) * w / scale * .5, my = -active * (pointer[1] - origin[1]) * h / scale * .5;
      if (exhibit.id === 'julia' || exhibit.id === 'mandelbrot') {
        fractal(g,buffer,exhibit.id,a,b,time,mx,my,w,h,origin);
        return;
      }
      g.fillStyle=background;
      g.fillRect(0,0,w,h);
      g.fillStyle='#8da0e1';
      for (let i=0;i<125;i++) {
        g.globalAlpha=.09+.29*noise(i);
        g.fillRect(noise(i,1)*w,noise(i,2)*h,1,1);
      }
      g.globalAlpha=1;
      g.save();
      g.translate(w * (1 + origin[0]) / 2,h * (1 - origin[1]) / 2);
      g.scale(scale,scale);
      g.lineWidth=.007;
      if (exhibit.particles) particleArt(g,exhibit.particles,a,b,time,mx,my);
      else art[exhibit.id](g,a,b,time,mx,my,active,w/(2*scale));
      g.restore();
    }
  };
}
