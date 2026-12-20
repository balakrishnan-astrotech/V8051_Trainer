// --------------------------------
// RESPONSIVE NAVIGATION MENU
// --------------------------------

const menuToggle = $("menuToggle");
const sideMenu = $("side_menu");

function closeMenu() {
    menuToggle.classList.remove("active");
    sideMenu.classList.remove("open");

    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open menu");
}

function openMenu() {
    menuToggle.classList.add("active");
    sideMenu.classList.add("open");

    menuToggle.setAttribute("aria-expanded", "true");
    menuToggle.setAttribute("aria-label", "Close menu");
}

// Toggle button
menuToggle.addEventListener("click", function () {

    const isOpen = sideMenu.classList.contains("open");

    if (isOpen) {
        closeMenu();
    } else {
        openMenu();
    }

});

// Close when selecting a navigation link
sideMenu.querySelectorAll("a").forEach(link => {

    link.addEventListener("click", closeMenu);

});

// Close when pressing Escape
document.addEventListener("keydown", function(event) {

    if (event.key === "Escape") {
        closeMenu();
    }

});

// Close when clicking outside
document.addEventListener("click", function(event) {

    if (
        sideMenu.classList.contains("open") &&
        !sideMenu.contains(event.target) &&
        !menuToggle.contains(event.target)
    ) {
        closeMenu();
    }

});

// Initial accessibility state
menuToggle.setAttribute("aria-expanded", "false");


/* V8051 two-pass assembler -> real MCS-51 machine code. Syntax: [label:] MNEMONIC ops ; comment
   Directives: ORG END EQU/DATA/BIT/CODE/XDATA (NAME EQU x) DB DW(high byte first) DS. Bits: P1.0, ACC.7, 20H.3, CY. */
const SFRN = {
  P0: 0x80, SP: 0x81, DPL: 0x82, DPH: 0x83, PCON: 0x87, TCON: 0x88, TMOD: 0x89, TL0: 0x8A, TL1: 0x8B, TH0: 0x8C, TH1: 0x8D, P1: 0x90, SCON: 0x98, SBUF: 0x99, P2: 0xA0, IE: 0xA8, P3: 0xB0, IP: 0xB8, PSW: 0xD0, ACC: 0xE0, B: 0xF0,
  CY: 0xD7, AC: 0xD6, F0: 0xD5, RS1: 0xD4, RS0: 0xD3, OV: 0xD2, P: 0xD0, TF1: 0x8F, TR1: 0x8E, TF0: 0x8D, TR0: 0x8C, IE1: 0x8B, IT1: 0x8A, IE0: 0x89, IT0: 0x88, EA: 0xAF, ES: 0xAC, ET1: 0xAB, EX1: 0xAA, ET0: 0xA9, EX0: 0xA8, TI: 0x99, RI: 0x98
};
function assemble(src) {
  const sym = Object.assign({}, SFRN), lbl = new Set(), errors = [], seen = new Set(), listing = []; let pc = 0, pass = 1, ln = 0, ended = false;
  const ev = e => {
    let s = e.replace(/HIGH\s*\(([^()]*)\)/gi, '(($1)>>8&255)').replace(/LOW\s*\(([^()]*)\)/gi, '(($1)&255)');
    s = s.replace(/'(.)'/g, (m, c) => c.charCodeAt(0)).replace(/\$/g, pc).replace(/[A-Za-z_?0-9][\w?]*/g, t => {
      const u = t.toUpperCase();
      if (/^[0-9][0-9A-F]*H$/.test(u)) return parseInt(u, 16);
      if (/^0X[0-9A-F]+$/.test(u)) return parseInt(u, 16);
      if (/^[01]+B$/.test(u)) return parseInt(u, 2);
      if (/^\d+D?$/.test(u)) return parseInt(u, 10);
      if (Object.prototype.hasOwnProperty.call(sym, u)) return sym[ u ];
      if (pass === 1) return 0;
      throw new Error('Undefined symbol: ' + t)
    });
    if (!/^[\d\s+\-*\/&|^~()<>%]*$/.test(s)) throw new Error('Bad expression: ' + e);
    return Math.floor(Function('return (' + s + ')')());
  };
  const bad = () => { throw new Error('Unsupported operand combination') };
  const b8 = v => { if (pass === 2 && (v < -128 || v > 255)) throw new Error('Value out of 8-bit range: ' + v); return v & 255 };
  const dr = x => { const v = ev(x.s); if (pass === 2 && (v < 0 || v > 255)) throw new Error('Direct address out of range: ' + v); return v & 255 };
  const bit = s => {
    const m = /^(.+)\.([0-7])$/.exec(s.trim()); if (!m) return b8(ev(s)); const b = ev(m[ 1 ]), n = +m[ 2 ];
    if (b >= 0x80) return (b & 0xF8) | n; if (b >= 0x20 && b <= 0x2F) return (b - 0x20) * 8 + n; if (pass === 2) throw new Error('Not bit-addressable: ' + m[ 1 ]); return 0
  };
  const rl = (x, end) => { const off = ev(x.s) - end; if (pass === 2 && (off < -128 || off > 127)) throw new Error('Branch target out of range (' + off + ' bytes)'); return off & 255 };
  const cls = o => {
    o = o.trim(); const u = o.toUpperCase(); let m;
    if ([ 'A', 'C', 'AB', 'DPTR', '@DPTR', '@A+DPTR', '@A+PC' ].includes(u)) return { k: u };
    if (m = /^R([0-7])$/.exec(u)) return { k: 'R', n: +m[ 1 ] };
    if (m = /^@R([01])$/.exec(u)) return { k: '@R', n: +m[ 1 ] };
    if (u[ 0 ] === '#') return { k: '#', v: ev(o.slice(1)) };
    if (u[ 0 ] === '/') return { k: '/', v: bit(o.slice(1)) };
    if (!o) bad(); return { k: 'x', s: o }
  };
  const S = x => x.k === '#' ? [ 4, [ b8(x.v) ] ] : x.k === 'x' ? [ 5, [ dr(x) ] ] : x.k === '@R' ? [ 6 + x.n, [] ] : x.k === 'R' ? [ 8 + x.n, [] ] : bad();
  const ONE = { NOP: 0, RET: 0x22, RETI: 0x32, RL: 0x23, RLC: 0x33, RR: 0x03, RRC: 0x13, SWAP: 0xC4, DA: 0xD4 };
  const enc = (mn, o) => {
    const [ a, b, c ] = o, ak = a && a.k, bk = b && b.k, F = { ADD: 0x20, ADDC: 0x30, SUBB: 0x90 };
    if (F[ mn ] !== undefined && ak === 'A' && b) { const [ l, e ] = S(b); return [ F[ mn ] + l, ...e ] }
    if (ONE[ mn ] !== undefined && (!a || ak === 'A')) return [ ONE[ mn ] ];
    if ((mn === 'MUL' || mn === 'DIV') && ak === 'AB') return [ mn === 'MUL' ? 0xA4 : 0x84 ];
    if (mn === 'ORL' || mn === 'ANL' || mn === 'XRL') {
      const x = { ORL: 0x40, ANL: 0x50, XRL: 0x60 }[ mn ];
      if (ak === 'A' && b) { const [ l, e ] = S(b); return [ x + l, ...e ] }
      if (ak === 'x' && bk === 'A') return [ x + 2, dr(a) ];
      if (ak === 'x' && bk === '#') return [ x + 3, dr(a), b8(b.v) ];
      if (ak === 'C' && mn !== 'XRL') { if (bk === '/') return [ mn === 'ORL' ? 0xA0 : 0xB0, b.v ]; if (bk === 'x') return [ mn === 'ORL' ? 0x72 : 0x82, bit(b.s) ] }
    }
    if (mn === 'INC' || mn === 'DEC') {
      const x = mn === 'INC' ? 0 : 0x10;
      if (ak === 'A') return [ x + 4 ]; if (ak === 'DPTR' && x === 0) return [ 0xA3 ]; if (ak === 'x') return [ x + 5, dr(a) ]; if (ak === '@R') return [ x + 6 + a.n ]; if (ak === 'R') return [ x + 8 + a.n ]
    }
    if (mn === 'MOV' && b) {
      if (ak === 'A') { if (bk === '#') return [ 0x74, b8(b.v) ]; if (bk === 'x') return [ 0xE5, dr(b) ]; if (bk === '@R') return [ 0xE6 + b.n ]; if (bk === 'R') return [ 0xE8 + b.n ] }
      if (ak === 'R') { if (bk === 'A') return [ 0xF8 + a.n ]; if (bk === '#') return [ 0x78 + a.n, b8(b.v) ]; if (bk === 'x') return [ 0xA8 + a.n, dr(b) ] }
      if (ak === '@R') { if (bk === 'A') return [ 0xF6 + a.n ]; if (bk === '#') return [ 0x76 + a.n, b8(b.v) ]; if (bk === 'x') return [ 0xA6 + a.n, dr(b) ] }
      if (ak === 'DPTR' && bk === '#') { if (pass === 2 && (b.v < 0 || b.v > 65535)) throw new Error('16-bit value out of range'); return [ 0x90, (b.v >> 8) & 255, b.v & 255 ] }
      if (ak === 'C' && bk === 'x') return [ 0xA2, bit(b.s) ];
      if (ak === 'x') {
        if (bk === 'C') return [ 0x92, bit(a.s) ]; if (bk === 'A') return [ 0xF5, dr(a) ]; if (bk === '#') return [ 0x75, dr(a), b8(b.v) ];
        if (bk === 'R') return [ 0x88 + b.n, dr(a) ]; if (bk === '@R') return [ 0x86 + b.n, dr(a) ]; if (bk === 'x') return [ 0x85, dr(b), dr(a) ]
      }
    }
    if (mn === 'MOVC' && ak === 'A') return bk === '@A+DPTR' ? [ 0x93 ] : bk === '@A+PC' ? [ 0x83 ] : bad();
    if (mn === 'MOVX') { if (ak === 'A') { if (bk === '@DPTR') return [ 0xE0 ]; if (bk === '@R') return [ 0xE2 + b.n ] } if (bk === 'A') { if (ak === '@DPTR') return [ 0xF0 ]; if (ak === '@R') return [ 0xF2 + a.n ] } }
    if (mn === 'PUSH' && ak === 'x') return [ 0xC0, dr(a) ];
    if (mn === 'POP' && ak === 'x') return [ 0xD0, dr(a) ];
    if (mn === 'XCH' && ak === 'A') { if (bk === 'R') return [ 0xC8 + b.n ]; if (bk === 'x') return [ 0xC5, dr(b) ]; if (bk === '@R') return [ 0xC6 + b.n ] }
    if (mn === 'XCHD' && ak === 'A' && bk === '@R') return [ 0xD6 + b.n ];
    const BT = { CLR: [ 0xE4, 0xC3, 0xC2 ], SETB: [ 0, 0xD3, 0xD2 ], CPL: [ 0xF4, 0xB3, 0xB2 ] }[ mn ];
    if (BT) { if (ak === 'A' && BT[ 0 ]) return [ BT[ 0 ] ]; if (ak === 'C') return [ BT[ 1 ] ]; if (ak === 'x') return [ BT[ 2 ], bit(a.s) ] }
    const J = { JZ: 0x60, JNZ: 0x70, JC: 0x40, JNC: 0x50, SJMP: 0x80 }[ mn ];
    if (J !== undefined && ak === 'x' && !b) return [ J, rl(a, pc + 2) ];
    const JB = { JB: 0x20, JNB: 0x30, JBC: 0x10 }[ mn ];
    if (JB !== undefined && ak === 'x' && bk === 'x') return [ JB, bit(a.s), rl(b, pc + 3) ];
    if (mn === 'CJNE' && c) {
      let x;
      if (ak === 'A' && bk === '#') x = [ 0xB4, b8(b.v) ]; else if (ak === 'A' && bk === 'x') x = [ 0xB5, dr(b) ];
      else if (ak === '@R' && bk === '#') x = [ 0xB6 + a.n, b8(b.v) ]; else if (ak === 'R' && bk === '#') x = [ 0xB8 + a.n, b8(b.v) ];
      if (x) return [ ...x, rl(c, pc + 3) ]
    }
    if (mn === 'DJNZ' && b) { if (ak === 'R') return [ 0xD8 + a.n, rl(b, pc + 2) ]; if (ak === 'x') return [ 0xD5, dr(a), rl(b, pc + 3) ] }
    if (mn === 'JMP' && ak === '@A+DPTR') return [ 0x73 ];
    if ((mn === 'LJMP' || mn === 'LCALL' || mn === 'JMP' || mn === 'CALL') && ak === 'x') { const t = ev(a.s); return [ mn === 'LJMP' || mn === 'JMP' ? 2 : 0x12, (t >> 8) & 255, t & 255 ] }
    if ((mn === 'AJMP' || mn === 'ACALL') && ak === 'x') {
      const t = ev(a.s);
      if (pass === 2 && (t & 0xF800) !== ((pc + 2) & 0xF800)) throw new Error(mn + ' target outside current 2K page');
      return [ (((t >> 8) & 7) << 5) | (mn === 'AJMP' ? 1 : 0x11), t & 255 ]
    }
    throw new Error('Unsupported instruction or operands: ' + mn)
  };
  const proc = raw => {
    let t = raw.replace(/;.*$/, '').trim(), m; if (!t) return;
    if (m = /^([A-Za-z_?][\w?]*)\s+(EQU|DATA|BIT|CODE|XDATA|IDATA)\s+(.+)$/i.exec(t)) { sym[ m[ 1 ].toUpperCase() ] = ev(m[ 3 ]); return }
    if (m = /^([A-Za-z_?][\w?]*)\s*:\s*(.*)$/.exec(t)) {
      const L = m[ 1 ].toUpperCase(); t = m[ 2 ].trim();
      if (pass === 1) { if (lbl.has(L)) throw new Error('Duplicate label: ' + L); lbl.add(L); sym[ L ] = pc }
    }
    if (!t) return;
    m = /^(\S+)\s*(.*)$/.exec(t); const mn = m[ 1 ].toUpperCase(), rest = m[ 2 ].trim(); let bytes;
    if (mn === 'ORG') { pc = ev(rest) & 0xFFFF; return }
    if (mn === 'END') { ended = true; return }
    if (mn === 'DS') { pc += ev(rest); return }
    if (mn === 'DB' || mn === 'DW') {
      bytes = []; for (let tk of rest.match(/"[^"]*"|'[^']*'|[^,]+/g) || []) {
        tk = tk.trim(); let s;
        if (mn === 'DB' && ((s = /^"(.*)"$/.exec(tk)) || (s = /^'(.{2,})'$/.exec(tk)))) for (const ch of s[ 1 ]) bytes.push(ch.charCodeAt(0) & 255);
        else if (mn === 'DB') bytes.push(b8(ev(tk))); else { const v = ev(tk); bytes.push((v >> 8) & 255, v & 255) }
      }
    }
    else bytes = enc(mn, rest ? rest.split(',').map(cls) : []);
    if (pass === 2) listing.push({ line: ln, addr: pc, bytes, text: t });
    pc = (pc + bytes.length) & 0xFFFF
  };
  const lines = src.split(/\r?\n/);
  for (pass = 1; pass <= 2; pass++) {
    pc = 0; ended = false;
    lines.forEach((raw, i) => { if (ended) return; ln = i + 1; try { proc(raw) } catch (e) { const k = ln + e.message; if (!seen.has(k)) { seen.add(k); errors.push({ line: ln, msg: e.message }) } } })
  }
  return { errors, listing, symbols: sym };
}
function load(cpu, r) { r.listing.forEach(l => l.bytes.forEach((b, i) => { cpu.code[ (l.addr + i) & 0xFFFF ] = b })) }
if (typeof module !== 'undefined') module.exports = { assemble, load };
