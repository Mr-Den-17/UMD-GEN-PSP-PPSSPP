/*
 * UMD GEN PSP — motor rápido de compresión y verificación.
 *
 *  - Comprime los bloques de 2 KB del CSO en paralelo (hilos de trabajo) y en UNA sola pasada.
 *  - Calcula el CRC32 de la imagen mientras la escribe (no hace falta releerla).
 *  - Verifica el archivo creado también en paralelo.
 *
 * El formato de salida no cambia: es un CSO v1 estándar (cabecera "CISO", bloques de 2048 bytes,
 * deflate crudo) y una ISO9660 sin modificar, igual que antes. Si el sistema no permite hilos o
 * escribir en una posición del archivo, se usa el plan B (misma salida, método anterior).
 *
 * Este archivo se incluye tal cual dentro de index.html y también se usa en las pruebas (Node).
 */
(function (root) {
  'use strict';

  const S = 2048;            // tamaño de bloque del CSO
  const CH = 8 << 20;        // lectura por tramos de 8 MiB
  const JOB = 512 << 10;     // trabajo por hilo: 512 KiB de datos (256 bloques)
  const PAKO_OPTS = { windowBits: 11, memLevel: 6 }; // bloques de 2 KB: ventana pequeña = más rápido, mismo tamaño (+0,03 %)

  /* ------------------------------------------------------------------ lógica que corre en cada hilo */
  // Se serializa con toString() y se ejecuta igual en un hilo de trabajo o en el hilo principal.
  function engine(pako) {
    // CRC32 "slicing-by-8"
    const T = new Int32Array(256 * 8);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
      T[i] = c;
    }
    for (let i = 0; i < 256; i++) {
      let c = T[i];
      for (let j = 1; j < 8; j++) { c = T[c & 255] ^ (c >>> 8); T[j * 256 + i] = c; }
    }
    function crc32(b, prev) {
      let c = ~(prev | 0), i = 0;
      const n = b.length;
      for (; i + 8 <= n; i += 8) {
        const a = c ^ (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24));
        const d = b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24);
        c = T[1792 + (a & 255)] ^ T[1536 + ((a >>> 8) & 255)] ^ T[1280 + ((a >>> 16) & 255)] ^ T[1024 + (a >>> 24)] ^
            T[768 + (d & 255)] ^ T[512 + ((d >>> 8) & 255)] ^ T[256 + ((d >>> 16) & 255)] ^ T[d >>> 24];
      }
      for (; i < n; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8);
      return (~c) >>> 0;
    }
    const view = (x) => (x instanceof Uint8Array ? x : new Uint8Array(x));
    const H = {
      ping() { return { result: 1 }; },
      // Comprime una tanda de bloques de 2 KB. Devuelve los datos ya concatenados, el tamaño de cada
      // bloque (con relleno si hay alineación) y su bandera "sin comprimir" en el bit 31.
      deflate(m) {
        const raw = view(m.buf), n = Math.ceil(raw.length / 2048);
        const out = new Uint8Array(n * 2049), sizes = new Uint32Array(n);
        const opts = Object.assign({ level: m.level }, m.opts);
        let p = 0;
        for (let i = 0; i < n; i++) {
          const b = raw.subarray(i * 2048, i * 2048 + 2048);
          const z = pako.deflateRaw(b, opts);
          const plain = z.length >= b.length, d = plain ? b : z;
          const s = p;
          out.set(d, p); p += d.length;
          if (m.al && (p & 1)) out[p++] = 0;
          sizes[i] = ((p - s) | (plain ? 0x80000000 : 0)) >>> 0;
        }
        return { result: { out: out.buffer, used: p, sizes, crc: crc32(raw, 0), len: raw.length }, transfer: [out.buffer, sizes.buffer] };
      },
      // Descomprime bloques y calcula el CRC32 de lo obtenido (verificación)
      verify(m) {
        const buf = view(m.buf), starts = m.starts, plain = m.plain, lens = m.lens;
        let crc = 0, len = 0, bad = false;
        for (let j = 0; j < lens.length; j++) {
          const c = buf.subarray(starts[j], starts[j + 1]);
          let d;
          if (plain[j]) d = c.subarray(0, lens[j]);
          else {
            try { d = pako.inflateRaw(c); } catch (e) { bad = true; break; }
          }
          if (d.length < lens[j] || (!plain[j] && d.length !== lens[j])) { bad = true; break; }
          if (d.length > lens[j]) d = d.subarray(0, lens[j]);
          crc = crc32(d, crc); len += d.length;
        }
        return { result: { crc, len, bad } };
      },
      crc(m) { const b = view(m.buf); return { result: { crc: crc32(b, 0), len: b.length } }; }
    };
    return { H, crc32 };
  }

  /* ------------------------------------------------------------------ CRC32: combinar dos CRC */
  function gfTimes(mat, vec) { let s = 0, i = 0; while (vec) { if (vec & 1) s ^= mat[i]; vec >>>= 1; i++; } return s >>> 0; }
  function gfSquare(sq, mat) { for (let n = 0; n < 32; n++) sq[n] = gfTimes(mat, mat[n]); }
  function crc32Combine(crc1, crc2, len2) {
    if (len2 <= 0) return crc1 >>> 0;
    const even = new Uint32Array(32), odd = new Uint32Array(32);
    odd[0] = 0xedb88320;
    let row = 1;
    for (let n = 1; n < 32; n++) { odd[n] = row; row <<= 1; }
    gfSquare(even, odd);
    gfSquare(odd, even);
    do {
      gfSquare(even, odd);
      if (len2 & 1) crc1 = gfTimes(even, crc1);
      len2 = Math.floor(len2 / 2);
      if (!len2) break;
      gfSquare(odd, even);
      if (len2 & 1) crc1 = gfTimes(odd, crc1);
      len2 = Math.floor(len2 / 2);
    } while (len2);
    return (crc1 ^ crc2) >>> 0;
  }

  /* ------------------------------------------------------------------ hilos de trabajo */
  const api = {
    // En el navegador crea un Worker desde un Blob; en las pruebas se sustituye.
    workerFactory(src) { return new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); },
    pakoSource: null,   // texto de pako para los hilos (se detecta solo en el navegador)
    pako: null          // objeto pako del hilo principal
  };

  function getPako() { return api.pako || (typeof pako !== 'undefined' ? pako : root.pako); }
  function getPakoSource() {
    if (api.pakoSource) return api.pakoSource;
    if (typeof document !== 'undefined') {
      for (const s of document.getElementsByTagName('script')) if (/^\s*\/\*! pako/.test(s.textContent)) return (api.pakoSource = s.textContent);
    }
    return null;
  }
  function autoThreads() {
    const hc = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4;
    return Math.max(1, Math.min(6, hc - 1));
  }

  async function makePool(n) {
    const local = engine(getPako());
    const inThread = () => ({
      inThread: true, size: 1,
      async run(m) { await new Promise((r) => setTimeout(r)); return local.H[m.t](m).result; },
      close() {}
    });
    const psrc = getPakoSource();
    if (!psrc) return inThread();
    let workers = [];
    try {
      const code = 'var pako=(function(module,exports,define){' + psrc + '\nreturn globalThis.pako;}).call(globalThis);\n' +
        'var __E=(' + engine.toString() + ')(pako);\n' +
        'onmessage=function(e){var m=e.data;try{var r=__E.H[m.t](m);postMessage({r:r.result},r.transfer||[]);}catch(err){postMessage({err:String(err&&err.message||err)});}};';
      for (let i = 0; i < n; i++) workers.push(api.workerFactory(code));
      // Comprobación inicial: si un hilo no responde, se usa el hilo principal
      await Promise.all(workers.map((w) => new Promise((res, rej) => {
        const t = setTimeout(() => rej(new Error('sin respuesta')), 5000);
        w.onmessage = () => { clearTimeout(t); res(); };
        w.onerror = (e) => { clearTimeout(t); rej(new Error((e && e.message) || 'error')); };
        w.postMessage({ t: 'ping' });
      })));
    } catch (e) {
      workers.forEach((w) => { try { w.terminate(); } catch (_) {} });
      return inThread();
    }
    const idle = workers.slice(), queue = [];
    let dead = null;
    const pump = () => {
      while (idle.length && queue.length) {
        const w = idle.pop(), job = queue.shift();
        w.job = job;
        w.postMessage(job.m, job.tr || []);
      }
    };
    workers.forEach((w) => {
      w.onmessage = (e) => {
        const job = w.job; w.job = null; idle.push(w);
        if (e.data.err) job.rej(new Error(e.data.err)); else job.res(e.data.r);
        pump();
      };
      w.onerror = (e) => {
        const job = w.job; w.job = null;
        dead = new Error((e && e.message) || 'Error en un hilo de compresión');
        if (job) job.rej(dead);
      };
    });
    return {
      inThread: false, size: workers.length,
      run(m, tr) {
        if (dead) return Promise.reject(dead);
        return new Promise((res, rej) => { queue.push({ m, tr, res, rej }); pump(); });
      },
      close() { workers.forEach((w) => { try { w.terminate(); } catch (_) {} }); }
    };
  }

  const hex = (c) => (c >>> 0).toString(16).padStart(8, '0');

  /* ------------------------------------------------------------------ escritura de CSO */
  async function writeCSO(src, write, prog, level, o) {
    o = o || {};
    level = level || 6;
    const size = src.size, n = Math.ceil(size / S);
    const al = o.al != null ? o.al : (size < 2 ** 31 ? 0 : 1);
    const ixLen = (n + 1) * 4, pad = (v) => v + (v % 2 ** al), start = pad(24 + ixLen);
    const ix = new Uint8Array(ixLen), x = new DataView(ix.buffer);
    const single = typeof write.at === 'function' && write.canSeek !== false && !o.twoPass;
    const pool = await makePool(o.threads || autoThreads());
    const opts = o.pakoOpts || PAKO_OPTS;
    try {
      let crc = 0, pos = start, idx = 0;

      // Lanza los trabajos de un tramo (lectura ya hecha) y devuelve sus promesas en orden
      const dispatch = (raw) => {
        const jobs = [];
        for (let a = 0; a < raw.length; a += JOB) {
          const sub = pool.inThread ? raw.subarray(a, a + JOB) : raw.slice(a, a + JOB);
          const m = { t: 'deflate', buf: pool.inThread ? sub : sub.buffer, level, al, opts };
          jobs.push(pool.run(m, pool.inThread ? undefined : [sub.buffer]));
        }
        return jobs;
      };
      // Recorre la imagen en tramos de 8 MiB con lectura anticipada.
      // keep=true: devuelve los datos comprimidos para escribirlos; false: solo calcula el índice.
      const pass = async (keep, doIndex, afterChunk) => {
        let readP = size > 0 ? src.read(0, Math.min(CH, size)) : null;
        let cur = readP ? { jobs: dispatch(await readP), o: 0 } : null;
        for (let off = 0; cur; off += CH) {
          const nextOff = off + CH;
          let nextP = null;
          if (nextOff < size) nextP = (async () => ({ jobs: dispatch(await src.read(nextOff, Math.min(CH, size - nextOff))), o: nextOff }))();
          const res = await Promise.all(cur.jobs);
          let total = 0;
          for (const r of res) {
            if (doIndex) {
              for (let i = 0; i < r.sizes.length; i++, idx++) {
                const len = r.sizes[i] & 0x7fffffff, plain = r.sizes[i] >>> 31;
                x.setUint32(idx * 4, ((pos / 2 ** al) | (plain ? 0x80000000 : 0)) >>> 0, true);
                pos += len;
              }
              crc = crc32Combine(crc, r.crc, r.len);
            }
            total += r.used;
          }
          if (keep) {
            const buf = new Uint8Array(total);
            let p = 0;
            for (const r of res) { buf.set(new Uint8Array(r.out, 0, r.used), p); p += r.used; }
            await afterChunk(buf, Math.min(1, nextOff / size));
          } else if (afterChunk) await afterChunk(null, Math.min(1, nextOff / size));
          cur = nextP ? await nextP : null;
        }
      };

      const header = () => {
        const h = new Uint8Array(start);
        h.set([67, 73, 83, 79]);                       // "CISO"
        new DataView(h.buffer).setUint32(4, 24, true); // tamaño de cabecera
        new DataView(h.buffer).setBigUint64(8, BigInt(size), true);
        new DataView(h.buffer).setUint32(16, S, true); // tamaño de bloque
        h[20] = 1; h[21] = al;                         // versión, alineación
        h.set(ix, 24);
        return h;
      };

      if (single) {
        // Una sola pasada: hueco para cabecera+índice, bloques, y al final se rellena el índice
        await write(new Uint8Array(start));
        let pending = null;
        await pass(true, true, async (buf, f) => {
          if (pending) await pending;
          pending = write(buf);
          if (prog) prog(f);
        });
        if (pending) await pending;
        x.setUint32(n * 4, pos / 2 ** al, true);
        await write.at(0, header());
      } else {
        // Plan B: dos pasadas (igual que antes, pero en paralelo)
        await pass(false, true, (_, f) => { if (prog) prog(f / 2); });
        x.setUint32(n * 4, pos / 2 ** al, true);
        await write(header());
        let pending = null;
        await pass(true, false, async (buf, f) => {
          if (pending) await pending;
          pending = write(buf);
          if (prog) prog(0.5 + f / 2);
        });
        if (pending) await pending;
      }
      src.__crc = crc;
      if (prog) prog(1);
    } finally {
      pool.close();
    }
  }

  /* ------------------------------------------------------------------ ISO sin comprimir */
  async function writeRaw(src, write, prog) {
    const local = engine(getPako());
    let crc = 0, nextP = src.size > 0 ? src.read(0, Math.min(CH, src.size)) : null;
    for (let o = 0; o < src.size; o += CH) {
      const c = await nextP;
      nextP = o + CH < src.size ? src.read(o + CH, Math.min(CH, src.size - o - CH)) : null;
      crc = local.crc32(c, crc);
      await write(c);
      if (prog) prog(Math.min(1, (o + CH) / src.size));
    }
    src.__crc = crc;
  }

  /* ------------------------------------------------------------------ verificación */
  async function crcRaw(src, prog) {
    const local = engine(getPako());
    let crc = 0, nextP = src.size > 0 ? src.read(0, Math.min(CH, src.size)) : null;
    for (let o = 0; o < src.size; o += CH) {
      const c = await nextP;
      nextP = o + CH < src.size ? src.read(o + CH, Math.min(CH, src.size - o - CH)) : null;
      crc = local.crc32(c, crc);
      if (prog) prog(Math.min(1, o / src.size));
    }
    return crc;
  }

  // CRC32 del contenido descomprimido de un CSO, descomprimiendo en paralelo
  async function verifyCSO(src, prog, o) {
    o = o || {};
    const h = await src.read(0, 24);
    if (String.fromCharCode(h[0], h[1], h[2], h[3]) !== 'CISO') throw new Error('No es un CSO válido');
    const dv = new DataView(h.buffer, h.byteOffset, h.byteLength);
    const size = Number(dv.getBigUint64(8, true)), bs = dv.getUint32(16, true), al = h[21];
    const n = Math.ceil(size / bs);
    const ib = await src.read(24, (n + 1) * 4);
    const ix = new DataView(ib.buffer, ib.byteOffset, ib.byteLength);
    const pos = (i) => (ix.getUint32(i * 4, true) & 0x7fffffff) * 2 ** al;
    const isPlain = (i) => ix.getUint32(i * 4, true) >>> 31;
    const pool = await makePool(o.threads || autoThreads());
    try {
      const jobsPer = 256;
      const dispatch = (region, base, i0, i1) => {
        const jobs = [];
        for (let a = i0; a < i1; a += jobsPer) {
          const b = Math.min(i1, a + jobsPer), k = b - a;
          const s0 = pos(a) - base, s1 = pos(b) - base;
          const starts = new Uint32Array(k + 1), plain = new Uint8Array(k), lens = new Uint32Array(k);
          for (let j = 0; j < k; j++) {
            starts[j] = pos(a + j) - pos(a);
            plain[j] = isPlain(a + j);
            lens[j] = Math.min(bs, size - (a + j) * bs);
          }
          starts[k] = s1 - s0;
          const sub = pool.inThread ? region.subarray(s0, s1) : region.slice(s0, s1);
          jobs.push(pool.run({ t: 'verify', buf: pool.inThread ? sub : sub.buffer, starts, plain, lens }, pool.inThread ? undefined : [sub.buffer]));
        }
        return jobs;
      };
      // agrupa bloques en regiones de ~8 MiB comprimidos
      const regionEnd = (i0) => { let i1 = i0 + 1; const base = pos(i0); while (i1 < n && pos(i1 + 1) - base <= CH) i1++; return i1; };
      let crc = 0, total = 0, i0 = 0;
      const load = async (a) => { const b = regionEnd(a), base = pos(a); return { a, b, base, region: await src.read(base, pos(b) - base) }; };
      let cur = n > 0 ? await load(0) : null;
      while (cur) {
        const jobs = dispatch(cur.region, cur.base, cur.a, cur.b);
        const nextP = cur.b < n ? load(cur.b) : null;
        for (const r of await Promise.all(jobs)) {
          if (r.bad) throw new Error('Un bloque del CSO no se puede descomprimir');
          crc = crc32Combine(crc, r.crc, r.len); total += r.len;
        }
        if (prog) prog(Math.min(1, cur.b / n));
        cur = nextP ? await nextP : null;
      }
      if (total !== size) throw new Error('El CSO descomprimido no tiene el tamaño esperado');
      return crc;
    } finally {
      pool.close();
    }
  }

  Object.assign(api, { writeCSO, writeRaw, verifyCSO, crcRaw, crc32Combine, hex, engine, autoThreads, S, CH });
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.UMD_FAST = api;
})(typeof window !== 'undefined' ? window : globalThis);
