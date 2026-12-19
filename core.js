const S=2048,CH=8<<20,sec=n=>Math.ceil(n/S);
const dv=u=>new DataView(u.buffer,u.byteOffset,u.byteLength);
const blobSrc=b=>({size:b.size,read:async(o,l)=>new Uint8Array(await b.slice(o,o+l).arrayBuffer())});
const bytesSrc=u=>({size:u.length,read:async(o,l)=>u.subarray(o,o+l)});
async function openImage(src){
  const h=await src.read(0,24);
  if(String.fromCharCode(...h.subarray(0,4))!=='CISO')return src;
  const d=dv(h),size=Number(d.getBigUint64(8,true)),bs=d.getUint32(16,true),al=h[21],n=Math.ceil(size/bs);
  const ix=dv((await src.read(24,(n+1)*4)).slice()),pos=i=>(ix.getUint32(i*4,true)&0x7fffffff)*2**al;
  return{size,cso:true,async read(o,l){
    l=Math.max(0,Math.min(l,size-o));const out=new Uint8Array(l);if(!l)return out;
    const a=Math.floor(o/bs),z=Math.floor((o+l-1)/bs),raw=await src.read(pos(a),pos(z+1)-pos(a));
    for(let i=a;i<=z;i++){
      let c=raw.subarray(pos(i)-pos(a),pos(i+1)-pos(a));
      c=ix.getUint32(i*4,true)>>>31?c.subarray(0,bs):pako.inflateRaw(c);
      const s=i*bs,f=Math.max(o,s),t=Math.min(o+l,s+c.length);out.set(c.subarray(f-s,t-s),f-o);
    }
    return out;
  }};
}
async function listISO(img){
  const pvd=await img.read(16*S,S);
  if(String.fromCharCode(...pvd.subarray(1,6))!=='CD001')throw Error('No es una imagen ISO/CSO válida');
  const files=[],seen=new Set();
  async function walk(lba,size,path){
    if(seen.has(lba))return;seen.add(lba);
    const b=await img.read(lba*S,size),d=dv(b);
    for(let p=0;p<size;){
      const n=b[p];if(!n){p=(Math.floor(p/S)+1)*S;continue}
      const nl=b[p+32],name=new TextDecoder().decode(b.subarray(p+33,p+33+nl)).replace(/;1$/,'');
      const e={path:path+name,lba:d.getUint32(p+2,true),size:d.getUint32(p+10,true),rec:lba*S+p};
      if(!(nl===1&&b[p+33]<2)){
        if(/[\/\\]/.test(name)||name==='..')throw Error('Nombre no permitido en la ISO');
        if(b[p+25]&2)await walk(e.lba,e.size,e.path+'/');else files.push(e);
      }
      p+=n;
    }
  }
  const d=dv(pvd);await walk(d.getUint32(158,true),d.getUint32(166,true),'');
  return files;
}
function compose(base,patches,size){
  return{size,async read(o,l){
    l=Math.max(0,Math.min(l,size-o));const out=new Uint8Array(l);
    if(base&&o<base.size)out.set(await base.read(o,Math.min(l,base.size-o)));
    for(const p of patches){const f=Math.max(o,p.off),t=Math.min(o+l,p.off+p.len);if(f>=t)continue;
      out.fill(0,f-o,t-o);const n=Math.min(t-p.off,p.src.size)-(f-p.off);
      if(n>0)out.set(await p.src.read(f-p.off,n),f-o);}
    return out;
  }};
}
const u32=v=>{const u=new Uint8Array(4);dv(u).setUint32(0,v,true);return u};
function both(u,o,v,n=4){const d=dv(u),m=n===4?'setUint32':'setUint16';d[m](o,v,true);d[m](o+n,v,false)}
const patch=(off,u)=>({off,len:u.length,src:bytesSrc(u)});
/* Reemplaza archivos sin reordenar el resto del disco */
function patchISO(img,files,repl){
  let end=sec(img.size);const out=[];
  for(const [f,src] of repl){
    const alone=files.filter(x=>x.lba===f.lba).length===1;let lba=f.lba,len=sec(f.size)*S;
    if(!alone||src.size>len){lba=end;end+=sec(src.size);len=sec(src.size)*S}
    out.push({off:lba*S,len,src});
    const r=new Uint8Array(16);both(r,0,lba);both(r,8,src.size);out.push(patch(f.rec+2,r));
  }
  const v=new Uint8Array(8);both(v,0,end);out.push(patch(16*S+80,v));
  return compose(img,out,end*S);
}
/* Crea una ISO nueva desde una lista {path,size,src}, en el orden recibido */
function buildISO(files,label='PSPGAME'){
  const enc=s=>new TextEncoder().encode(s),root={name:'\0',kids:new Map(),dir:true};root.up=root;
  for(const f of files){let d=root;const parts=f.path.split('/'),name=parts.pop();
    for(const p of parts){if(!d.kids.has(p))d.kids.set(p,{name:p,kids:new Map(),dir:true,up:d});d=d.kids.get(p)}
    d.kids.set(name,{name,file:f});}
  const sorted=d=>[...d.kids.values()].sort((a,b)=>a.name<b.name?-1:1);
  const rlen=n=>33+n+(n%2?0:1),nb=k=>enc(k.dir?k.name:k.name+';1');
  const dirs=[root];for(let i=0;i<dirs.length;i++){dirs[i].no=i+1;dirs.push(...sorted(dirs[i]).filter(k=>k.dir))}
  for(const d of dirs){let p=68;for(const k of sorted(d)){const n=rlen(nb(k).length);if(p%S+n>S)p=sec(p)*S;p+=n}d.size=sec(p)*S}
  const pts=dirs.reduce((a,d)=>a+8+enc(d.name).length+enc(d.name).length%2,0);
  let next=18+2*sec(pts);const L=18,M=18+sec(pts);
  for(const d of dirs){d.lba=next;next+=d.size/S}
  const patches=[];
  for(const f of files){f.lba=next;patches.push({off:next*S,len:sec(f.size)*S,src:f.src});next+=sec(f.size)}
  const rec=(k,name)=>{const u=new Uint8Array(rlen(name.length));u[0]=u.length;
    both(u,2,k.dir?k.lba:k.file.lba);both(u,10,k.dir?k.size:k.file.size);
    u.set([100,1,1],18);u[25]=k.dir?2:0;both(u,28,1,2);u[32]=name.length;u.set(name,33);return u};
  for(const d of dirs){const u=new Uint8Array(d.size);let p=0;
    for(const [k,n] of [[d,[0]],[d.up,[1]],...sorted(d).map(k=>[k,nb(k)])]){const r=rec(k,n);if(p%S+r.length>S)p=sec(p)*S;u.set(r,p);p+=r.length}
    patches.push(patch(d.lba*S,u));}
  for(const [at,le] of [[L,true],[M,false]]){const u=new Uint8Array(pts),x=dv(u);let p=0;
    for(const d of dirs){const n=enc(d.name);u[p]=n.length;x.setUint32(p+2,d.lba,le);x.setUint16(p+6,d.up.no,le);u.set(n,p+8);p+=8+n.length+n.length%2}
    patches.push(patch(at*S,u));}
  const v=new Uint8Array(S),txt=(o,l,s)=>{v.fill(32,o,o+l);v.set(enc(s).subarray(0,l),o)};
  v[0]=1;v.set(enc('CD001'),1);v[6]=1;txt(8,32,'PSP GAME');txt(40,32,label);both(v,80,next);
  both(v,120,1,2);both(v,124,1,2);both(v,128,S,2);both(v,132,pts);dv(v).setUint32(140,L,true);dv(v).setUint32(148,M,false);
  v.set(rec(root,[0]),156);txt(190,623,'');txt(574,128,'PSP GAME');
  for(let o=813;o<881;o+=17)v.set(enc('0'.repeat(16)),o);v[881]=1;
  patches.push(patch(16*S,v),patch(17*S,Uint8Array.from([255,67,68,48,48,49,1])));
  return compose(null,patches,next*S);
}
async function writeRaw(src,write,prog){
  for(let o=0;o<src.size;o+=CH){await write(await src.read(o,CH));prog(Math.min(1,(o+CH)/src.size))}
}
/* Dos pasadas: la primera calcula el índice, la segunda escribe */
async function writeCSO(src,write,prog,level=9){
  const n=Math.ceil(src.size/S),al=src.size<2**31?0:1,ix=new Uint8Array((n+1)*4),x=dv(ix);
  const pad=v=>v+(v%2**al),start=pad(24+ix.length);
  async function pass(fn,base){for(let o=0,i=0;o<src.size;o+=CH){
    const c=await src.read(o,CH),parts=[];
    for(let p=0;p<c.length;p+=S,i++){const b=c.subarray(p,p+S),z=pako.deflateRaw(b,{level}),plain=z.length>=b.length,d=plain?b:z;
      fn(i,d,plain,parts)}
    if(parts.length)await write(new Uint8Array(await new Blob(parts).arrayBuffer()));
    prog(base+Math.min(1,(o+CH)/src.size)/2);await new Promise(r=>setTimeout(r));
  }}
  let pos=start;
  await pass((i,d,plain)=>{x.setUint32(i*4,(pos/2**al|(plain?0x80000000:0))>>>0,true);pos=pad(pos+d.length)},0);
  x.setUint32(n*4,pos/2**al,true);
  const h=new Uint8Array(start);h.set([67,73,83,79]);h.set(u32(24),4);dv(h).setBigUint64(8,BigInt(src.size),true);h.set(u32(S),16);h[20]=1;h[21]=al;h.set(ix,24);
  await write(h);
  await pass((i,d,plain,parts)=>{parts.push(d);if(d.length%2**al)parts.push(new Uint8Array(1))},.5);
}
if(typeof module!=='undefined')module.exports={blobSrc,bytesSrc,openImage,listISO,patchISO,buildISO,writeRaw,writeCSO};
