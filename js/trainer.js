// Shared navigation menu
const menuToggle = document.getElementById("menuToggle");
const sideMenu = document.getElementById("side_menu");

if (menuToggle && sideMenu) {
    menuToggle.addEventListener("click", () => {
        const isOpen = menuToggle.classList.toggle("active");
        sideMenu.style.left = isOpen ? "0%" : "-100%";
    });
}


/* V8051 hexadecimal trainer: drives the shared CPU8051 instance. */
const cpu = new CPU8051(), $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const S = { on: false, mode: 'off', buf: '', addr: 0, space: 'code', t: null, n: 0 };

// Receive program from Assembly Mode
try {

  const saved = localStorage.getItem("V8051_TRANSFER");

  if (saved) {

    const transfer = JSON.parse(saved);

    if (Array.isArray(transfer.segments)) {

      transfer.segments.forEach(segment => {

        if (
          Number.isInteger(segment.addr) &&
          segment.addr >= 0 &&
          segment.addr <= 0xFFFF &&
          Array.isArray(segment.bytes)
        ) {

          segment.bytes.forEach((byte, index) => {

            const address = segment.addr + index;

            if (
              address <= 0xFFFF &&
              Number.isInteger(byte) &&
              byte >= 0 &&
              byte <= 255
            ) {
              cpu.code[address] = byte;
            }

          });

        }

      });

      cpu.reset();

      S.addr = transfer.startAddress & 0xFFFF;

      console.log(
        "Assembly program received:",
        transfer.name,
        "Start:",
        S.addr.toString(16).toUpperCase()
      );

      localStorage.removeItem("V8051_TRANSFER");

    }

  }

} catch (error) {

  console.error("Program transfer failed:", error);

}

const SPC = { code: [ cpu.code, 0xFFFF ], xram: [ cpu.xram, 0xFFFF ], iram: [ cpu.iram, 0x7F ] };
const G = { a: [ 1.2, 0, 7.6, 1.6 ], f: [ 0, 1.4, 1.6, 7 ], b: [ 8.4, 1.4, 1.6, 7 ], g: [ 1.2, 8.2, 7.6, 1.6 ], e: [ 0, 9.6, 1.6, 7 ], c: [ 8.4, 9.6, 1.6, 7 ], d: [ 1.2, 16.4, 7.6, 1.6 ] };
const M = { '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', 'A': 'abcefg', 'B': 'cdefg', 'C': 'adef', 'D': 'bcdeg', 'E': 'adefg', 'F': 'aefg', '-': 'g', ' ': '' };
const digits = [];
for (let i = 0; i < 6; i++) {
  if (i === 4) $('disp').insertAdjacentHTML('beforeend', '<span class="gap"></span>');
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 10 18'); s.r = {};
  for (const k in G) { const r = document.createElementNS(NS, 'rect');[ r.x, r.y, r.w, r.h ] = G[ k ];[ 'x', 'y', 'width', 'height' ].forEach((n, j) => r.setAttribute(n, G[ k ][ j ])); s.append(r); s.r[ k ] = r }
  $('disp').append(s); digits.push(s)
}
function show(txt) { txt.split('').forEach((ch, i) => { const on = M[ ch ] || ''; for (const k in G) digits[ i ].r[ k ].setAttribute('fill', on.includes(k) ? '#ff4a36' : '#2b1412') }) }
const pad = (s, n, c = ' ') => s.padStart(n, c);
for (const h of '0123456789ABCDEF') $('pad').insertAdjacentHTML('beforeend', `<button class="h" data-h="${h}">${h}</button>`);
const rdM = a => SPC[ S.space ][ 0 ][ a ], wrM = (a, v) => { SPC[ S.space ][ 0 ][ a ] = v };
const say = t => $('msg').textContent = t;

function refresh() {
  if (!S.on) { show('      '); say('Trainer is OFF. Press START.'); info(); return }
  const m = S.mode; let a, d;
  if (m === 'idle') { a = '----'; d = '--' }
  else if (m === 'addr' || m === 'exec') { a = S.buf ? pad(S.buf, 4) : '----'; d = '  ' }
  else if (m === 'data') { a = hex(S.addr, 4); d = S.buf ? pad(S.buf, 2) : hex(rdM(S.addr), 2) }
  else { a = hex(cpu.pc, 4); d = hex(cpu.A, 2) }
  show(a + d); info();
}
function info() {
  const r = []; for (let i = 0; i < 8; i++)r.push('R' + i + '=' + hex(cpu.R(i), 2));
  const p1 = cpu.sfr[ 0x10 ]; let leds = ''; for (let i = 7; i >= 0; i--)leds += `<i class="led${p1 >> i & 1 ? ' on' : ''}"></i>`;
  const base = S.addr & ~7 & SPC[ S.space ][ 1 ]; let dump = '';
  for (let k = 0; k < 4; k++) { const b = (base + k * 8) & SPC[ S.space ][ 1 ]; dump += hex(b, 4) + ': '; for (let j = 0; j < 8; j++)dump += hex(SPC[ S.space ][ 0 ][ (b + j) & SPC[ S.space ][ 1 ] ] || 0, 2) + ' '; dump += '\n' }
  $('info').innerHTML = `A=${hex(cpu.A, 2)} B=${hex(cpu.B, 2)} DPTR=${hex(cpu.dptr, 4)} PC=${hex(cpu.pc, 4)} SP=${hex(cpu.SP, 2)}\nPSW=${hex(cpu.psw, 2)} CY=${cpu.CY} ${r.join(' ')}\nP1 ${leds}\nUART: ${cpu.tx.map(c => String.fromCharCode(c)).join('').replace(/</g, '&lt;')}\n--- ${S.space.toUpperCase()} ---\n${dump}`;
}
function commit() { if (S.buf !== '') { wrM(S.addr, parseInt(S.buf, 16)); S.buf = '' } }
function stop() { clearInterval(S.t); S.t = null }
function run(a) {
  cpu.reset(); cpu.pc = a; S.mode = 'run'; S.n = 0; say('Running from ' + hex(a, 4) + 'H ... (EXIT to stop)'); S.t = setInterval(() => {
    for (let i = 0; i < 4000 && !cpu.halt && !cpu.looped; i++) { cpu.step(); S.n++ }
    if (cpu.halt) { stop(); S.mode = 'done'; show(hex(cpu.pc, 4) + 'EE'); say('ERROR: ' + cpu.halt); info() }
    else if (cpu.looped) { stop(); S.mode = 'done'; say('Program finished (self-loop at ' + hex(cpu.pc, 4) + 'H). A=' + hex(cpu.A, 2) + 'H'); refresh() }
    else if (S.n > 5e6) { stop(); S.mode = 'done'; say('Execution limit reached (5,000,000 instructions).'); refresh() }
    else refresh()
  }, 20)
}

function ctl(k) {
  if (k === 'START') { S.on = true; stop(); S.mode = 'idle'; S.buf = ''; say('Programming mode. MEM ADD, address, GO.'); return refresh() }
  if (!S.on) return;
  const m = S.mode;
  if (k === 'OFF') { stop(); S.on = false; S.mode = 'off'; return refresh() }
  if (k === 'RESET') {
    stop(); cpu.reset(); S.mode = 'idle'; S.buf = '';
    if (confirm('CPU reset.\nAlso clear ALL memory (code, XRAM, IRAM)?')) { cpu.code.fill(0); cpu.xram.fill(0); cpu.iram.fill(0) }
    say('Reset done.'); return refresh()
  }
  if (k === 'EXIT') { stop(); S.mode = 'idle'; S.buf = ''; say('Idle.'); return refresh() }
  if (m === 'run') return;
  switch (k) {
    case 'MEMADD': S.mode = 'addr'; S.buf = ''; say('Enter address (' + S.space + '), then GO.'); break;
    case 'CLR': S.buf = ''; break;
    case 'EXECUTE': S.mode = 'exec'; S.buf = ''; say('Enter start address, then GO.'); break;
    case 'GO': if (m === 'addr') { if (S.buf) S.addr = parseInt(S.buf, 16) & SPC[ S.space ][ 1 ]; S.buf = ''; S.mode = 'data'; say('Type data, NEXT stores it.') }
    else if (m === 'exec') { run(S.buf ? parseInt(S.buf, 16) : 0); return } break;
    case 'NEXT': case 'PREV': if (m === 'data') { commit(); S.addr = (S.addr + (k === 'NEXT' ? 1 : -1)) & SPC[ S.space ][ 1 ] } break;
  }
  refresh();
}
function hexkey(h) {
  if (!S.on) return; const m = S.mode;
  if (m === 'addr' || m === 'exec') S.buf = (S.buf + h).slice(-4); else if (m === 'data') S.buf = (S.buf + h).slice(-2); else return; refresh()
}
$('ctl').onclick = e => e.target.dataset.k && ctl(e.target.dataset.k);
$('pad').onclick = e => e.target.dataset.h && hexkey(e.target.dataset.h);
$('space').onchange = e => { S.space = e.target.value; S.addr &= SPC[ S.space ][ 1 ]; S.buf = ''; refresh() };
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'SELECT') return; const k = e.key, K = { Enter: 'GO', ArrowRight: 'NEXT', n: 'NEXT', ArrowLeft: 'PREV', p: 'PREV', Escape: 'EXIT', Backspace: 'CLR', x: 'EXECUTE', m: 'MEMADD' };
  if (/^[0-9a-f]$/i.test(k)) hexkey(k.toUpperCase()); else if (K[ k ]) ctl(K[ k ])
});
/* Demo from the project spec: XRAM[1100H]+XRAM[1101H] -> XRAM[1102H] (expect 25H+35H=5AH) */
$('demo').onclick = () => {
  cpu.code.set([ 0x90, 0x11, 0x00, 0xE0, 0xF8, 0xA3, 0xE0, 0x28, 0xA3, 0xF0, 0x80, 0xFE ], 0); cpu.xram[ 0x1100 ] = 0x25; cpu.xram[ 0x1101 ] = 0x35; cpu.xram[ 0x1102 ] = 0;
  say('Demo loaded at 0000H. EXECUTE, 0000, GO. Then set XRAM and view 1102H = 5A.')
};
refresh();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');

