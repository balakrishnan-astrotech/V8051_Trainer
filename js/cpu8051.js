/* V8051 core: Intel MCS-51. Separate CODE(64K), IRAM(128), SFR(128), XRAM(64K) spaces. */
const hex = (v, n) => v.toString(16).toUpperCase().padStart(n, '0');
const CYC = new Uint8Array(256).fill(1);
for (let o = 0; o < 256; o++) { const l = o & 15, h = o >> 4; if (l === 1 || (h === 11 && l >= 4) || (h === 13 && (l === 5 || l >= 8))) CYC[ o ] = 2; }
[ 2, 0x12, 0x22, 0x32, 0x10, 0x20, 0x30, 0x40, 0x50, 0x60, 0x70, 0x80, 0x43, 0x53, 0x63, 0x72, 0x82, 0x92, 0xA0, 0xB0, 0x73, 0x83, 0x90, 0x93, 0xA3, 0xC0, 0xD0, 0xE0, 0xE2, 0xE3, 0xF0, 0xF2, 0xF3, 0x75, 0xA6, 0xA7 ].forEach(o => CYC[ o ] = 2);
for (let o = 0x85; o <= 0x8F; o++)CYC[ o ] = 2; for (let o = 0xA8; o <= 0xAF; o++)CYC[ o ] = 2; CYC[ 0xA4 ] = CYC[ 0x84 ] = 4;

class CPU8051 {
  constructor() { this.code = new Uint8Array(65536); this.xram = new Uint8Array(65536); this.iram = new Uint8Array(128); this.sfr = new Uint8Array(128); this.pins = [ 255, 255, 255, 255 ]; this.tx = []; this.reset(); }
  reset() { this.sfr.fill(0); for (let i = 0; i < 4; i++)this.sfr[ i * 16 ] = 255; this.sfr[ 1 ] = 7; this.pc = 0; this.halt = null; this.looped = false; this.cycles = 0; this.tx = []; }
  get A() { return this.sfr[ 0x60 ] } set A(v) { this.sfr[ 0x60 ] = v & 255 }
  get B() { return this.sfr[ 0x70 ] } set B(v) { this.sfr[ 0x70 ] = v & 255 }
  get SP() { return this.sfr[ 1 ] }
  get dptr() { return (this.sfr[ 3 ] << 8) | this.sfr[ 2 ] } set dptr(v) { this.sfr[ 3 ] = v >> 8; this.sfr[ 2 ] = v }
  get psw() { let a = this.A, p = 0; while (a) { p ^= a & 1; a >>= 1 } return (this.sfr[ 0x50 ] & 0xFE) | p }
  get CY() { return this.sfr[ 0x50 ] >> 7 & 1 }
  setP(m, on) { this.sfr[ 0x50 ] = on ? this.sfr[ 0x50 ] | m : this.sfr[ 0x50 ] & ~m }
  bank() { return this.sfr[ 0x50 ] & 0x18 }
  R(n) { return this.iram[ this.bank() + n ] }
  f() { const v = this.code[ this.pc ]; this.pc = (this.pc + 1) & 0xFFFF; return v }
  f16() { const h = this.f(); return (h << 8) | this.f() }
  err(m) { this.halt = m }
  /* direct-address read/write: <80H IRAM, >=80H SFR. raw=1 reads port latch (read-modify-write) */
  rd(a, raw) { if (a < 128) return this.iram[ a ]; if (a === 0xD0) return this.psw; const v = this.sfr[ a - 128 ]; return (!raw && a <= 0xB0 && (a & 15) === 0) ? v & this.pins[ (a - 128) >> 4 ] : v }
  wr(a, v) { if (a < 128) this.iram[ a ] = v; else { this.sfr[ a - 128 ] = v; if (a === 0x99) { this.tx.push(v); this.sfr[ 0x18 ] |= 2; this.onTx && this.onTx(v) } } }
  /* operand locator: 0x100|addr = register-indirect (IRAM only), else direct address */
  loc(lo) { return lo === 4 ? 0xE0 : lo === 5 ? this.f() : lo < 8 ? 0x100 | this.R(lo & 1) : this.bank() + (lo & 7) }
  rdL(l, raw) { return l & 256 ? ((l & 255) < 128 ? this.iram[ l & 127 ] : 0) : this.rd(l, raw) }
  wrL(l, v) { if (l & 256) { if ((l & 255) < 128) this.iram[ l & 127 ] = v } else this.wr(l, v) }
  src(lo) { return lo === 4 ? this.f() : this.rdL(this.loc(lo)) }
  bit(b) { return b < 128 ? [ 0x20 + (b >> 3), 1 << (b & 7) ] : [ b & 0xF8, 1 << (b & 7) ] }
  rb(b, raw) { const [ a, m ] = this.bit(b); return this.rd(a, raw) & m ? 1 : 0 }
  wb(b, v) { const [ a, m ] = this.bit(b), x = this.rd(a, 1); this.wr(a, v ? x | m : x & ~m) }
  jr(c) { const r = this.f(); if (c) this.pc = (this.pc + (r << 24 >> 24)) & 0xFFFF }
  push(v) { const sp = (this.sfr[ 1 ] + 1) & 255; this.sfr[ 1 ] = sp; if (sp < 128) this.iram[ sp ] = v; else this.err('Stack overflow (SP>7FH)') }
  pop() { const sp = this.sfr[ 1 ]; if (sp === 0) this.err('Stack underflow'); this.sfr[ 1 ] = (sp - 1) & 255; return sp < 128 ? this.iram[ sp ] : 0 }
  add(v, c) { const a = this.A, r = a + v + c; this.setP(0x80, r > 255); this.setP(0x40, ((a & 15) + (v & 15) + c) > 15); this.setP(4, (r > 255) !== (((a & 127) + (v & 127) + c) > 127)); this.A = r }
  sub(v, c) { const a = this.A, r = a - v - c; this.setP(0x80, r < 0); this.setP(0x40, ((a & 15) - (v & 15) - c) < 0); this.setP(4, (r < 0) !== (((a & 127) - (v & 127) - c) < 0)); this.A = r }
  /* Timers 0/1: modes 0-2, internal clock (1 count / machine cycle). Counter mode, GATE, mode 3 not simulated. */
  tick(n) {
    const s = this.sfr; while (n--) for (let t = 0; t < 2; t++) {
      const m = (s[ 9 ] >> (4 * t)) & 15; if ((m & 4) || !(s[ 8 ] & (0x10 << (2 * t)))) continue; const mode = m & 3; if (mode === 3) continue;
      let L = s[ 10 + t ], H = s[ 12 + t ], ov = 0; if (mode === 0) L &= 31;
      if (mode === 2) { if (++L > 255) { L = H; ov = 1 } } else if (++L >= (mode ? 256 : 32)) { L = 0; if (++H > 255) { H = 0; ov = 1 } }
      s[ 10 + t ] = L; s[ 12 + t ] = H; if (ov) s[ 8 ] |= 0x20 << (2 * t);
    }
  }
  step() {
    if (this.halt) return false;
    const pc0 = this.pc, op = this.f(), lo = op & 15, hi = op >> 4;
    if (lo === 1) { const a = this.f(), t = ((op >> 5) << 8) | a; if (op & 16) { this.push(this.pc & 255); this.push(this.pc >> 8) } this.pc = (this.pc & 0xF800) | t }  // AJMP/ACALL
    else if (lo >= 4 && op !== 0xA5) {
      switch (hi) {
        case 0: case 1: { const l = this.loc(lo); this.wrL(l, this.rdL(l, 1) + (hi ? -1 : 1)); break }
        case 2: this.add(this.src(lo), 0); break;
        case 3: this.add(this.src(lo), this.CY); break;
        case 9: this.sub(this.src(lo), this.CY); break;
        case 4: this.A |= this.src(lo); break;
        case 5: this.A &= this.src(lo); break;
        case 6: this.A ^= this.src(lo); break;
        case 7: { const l = this.loc(lo); this.wrL(l, this.f()); break }
        case 8: if (lo === 4) { const b = this.B; this.setP(0x80, 0); if (b === 0) this.setP(4, 1); else { const a = this.A; this.A = (a / b) | 0; this.B = a % b; this.setP(4, 0) } }
        else if (lo === 5) { const s = this.f(), d = this.f(); this.wr(d, this.rd(s)) }
        else { const l = this.loc(lo), d = this.f(); this.wr(d, this.rdL(l)) } break;
        case 10: if (lo === 4) { const r = this.A * this.B; this.A = r; this.B = r >> 8; this.setP(0x80, 0); this.setP(4, r > 255) }
        else { const l = this.loc(lo); this.wrL(l, this.rd(this.f())) } break;
        case 11: { let a, b; if (lo === 4) { a = this.A; b = this.f() } else if (lo === 5) { a = this.A; b = this.rd(this.f()) } else { a = this.rdL(this.loc(lo)); b = this.f() } this.setP(0x80, a < b); this.jr(a !== b); break } // CJNE
        case 12: if (lo === 4) { const a = this.A; this.A = (a << 4) | (a >> 4) } else { const l = this.loc(lo), t = this.rdL(l, 1); this.wrL(l, this.A); this.A = t } break;
        case 13: if (lo === 4) { // DA A
          let a = this.A, cy = this.CY; if ((a & 15) > 9 || this.sfr[ 0x50 ] & 0x40) a += 6; if (a > 255) cy = 1;
          a &= 255; if (cy || a > 0x9F) { a += 0x60; if (a > 255) cy = 1 } this.A = a; this.setP(0x80, cy)
        }
        else if (lo === 6 || lo === 7) { const l = this.loc(lo), t = this.rdL(l), a = this.A; this.wrL(l, (t & 0xF0) | (a & 15)); this.A = (a & 0xF0) | (t & 15) }
        else { const l = this.loc(lo), v = (this.rdL(l, 1) - 1) & 255; this.wrL(l, v); this.jr(v !== 0) } break;
        case 14: this.A = lo === 4 ? 0 : this.rdL(this.loc(lo)); break;
        case 15: if (lo === 4) this.A = ~this.A; else this.wrL(this.loc(lo), this.A); break;
      }
    } else switch (op) {
      case 0x00: break;
      case 0x02: this.pc = this.f16(); break;
      case 0x12: { const t = this.f16(); this.push(this.pc & 255); this.push(this.pc >> 8); this.pc = t; break }
      case 0x22: case 0x32: { const h = this.pop(), l = this.pop(); this.pc = (h << 8) | l; break }
      case 0x03: { const a = this.A; this.A = (a >> 1) | (a << 7); break }
      case 0x13: { const a = this.A; this.A = (a >> 1) | (this.CY << 7); this.setP(0x80, a & 1); break }
      case 0x23: { const a = this.A; this.A = (a << 1) | (a >> 7); break }
      case 0x33: { const a = this.A; this.A = (a << 1) | this.CY; this.setP(0x80, a & 128); break }
      case 0x10: { const b = this.f(), v = this.rb(b, 1); if (v) this.wb(b, 0); this.jr(v); break }
      case 0x20: { const b = this.f(); this.jr(this.rb(b)); break }
      case 0x30: { const b = this.f(); this.jr(!this.rb(b)); break }
      case 0x40: this.jr(this.CY); break;
      case 0x50: this.jr(!this.CY); break;
      case 0x60: this.jr(this.A === 0); break;
      case 0x70: this.jr(this.A !== 0); break;
      case 0x80: this.jr(true); break;
      case 0x42: { const d = this.f(); this.wr(d, this.rd(d, 1) | this.A); break }
      case 0x52: { const d = this.f(); this.wr(d, this.rd(d, 1) & this.A); break }
      case 0x62: { const d = this.f(); this.wr(d, this.rd(d, 1) ^ this.A); break }
      case 0x43: { const d = this.f(), i = this.f(); this.wr(d, this.rd(d, 1) | i); break }
      case 0x53: { const d = this.f(), i = this.f(); this.wr(d, this.rd(d, 1) & i); break }
      case 0x63: { const d = this.f(), i = this.f(); this.wr(d, this.rd(d, 1) ^ i); break }
      case 0x72: this.setP(0x80, this.CY | this.rb(this.f())); break;
      case 0x82: this.setP(0x80, this.CY & this.rb(this.f())); break;
      case 0xA0: this.setP(0x80, this.CY | !this.rb(this.f())); break;
      case 0xB0: this.setP(0x80, this.CY & !this.rb(this.f())); break;
      case 0x92: this.wb(this.f(), this.CY); break;
      case 0xA2: this.setP(0x80, this.rb(this.f())); break;
      case 0xB2: { const b = this.f(); this.wb(b, !this.rb(b, 1)); break }
      case 0xC2: this.wb(this.f(), 0); break;
      case 0xD2: this.wb(this.f(), 1); break;
      case 0xB3: this.setP(0x80, !this.CY); break;
      case 0xC3: this.setP(0x80, 0); break;
      case 0xD3: this.setP(0x80, 1); break;
      case 0x73: this.pc = (this.A + this.dptr) & 0xFFFF; break;
      case 0x83: this.A = this.code[ (this.pc + this.A) & 0xFFFF ]; break;      // MOVC A,@A+PC (PC = next instr)
      case 0x93: this.A = this.code[ (this.dptr + this.A) & 0xFFFF ]; break;    // MOVC A,@A+DPTR
      case 0x90: this.dptr = this.f16(); break;
      case 0xA3: this.dptr = (this.dptr + 1) & 0xFFFF; break;
      case 0xC0: this.push(this.rd(this.f())); break;
      case 0xD0: { const d = this.f(); this.wr(d, this.pop()); break }
      case 0xE0: this.A = this.xram[ this.dptr ]; break;
      case 0xF0: this.xram[ this.dptr ] = this.A; break;
      case 0xE2: case 0xE3: this.A = this.xram[ (this.sfr[ 0x20 ] << 8) | this.R(op & 1) ]; break;  // high byte = P2
      case 0xF2: case 0xF3: this.xram[ (this.sfr[ 0x20 ] << 8) | this.R(op & 1) ] = this.A; break;
      default: this.err(`${op === 0xA5 ? 'Reserved' : 'Illegal'} opcode ${hex(op, 2)}H at ${hex(pc0, 4)}H`);
    }
    if (this.pc === pc0 && (op === 0x80 || op === 2)) this.looped = true;   // SJMP $ / LJMP $ = end-of-program idiom
    this.tick(CYC[ op ]); this.cycles += CYC[ op ]; return true;
  }
}
