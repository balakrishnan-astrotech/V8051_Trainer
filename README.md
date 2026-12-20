# V8051 (core build)
Run: serve this folder (Acode "Run" works) and open index.html. Classic scripts, no build step.

## Trainer workflow
START → MEM ADD → type address → GO → type byte → NEXT (stores, advances). PREV steps back.
EXECUTE → type start address → GO runs; EXIT stops. Use the memory selector for CODE / XRAM / IRAM entry.
LOAD DEMO loads the spec's DPTR/MOVX program; run it, then inspect XRAM 1102H (expect 5AH).
Keyboard: 0-9/A-F, Enter=GO, N/→=NEXT, P/←=PREV, Esc=EXIT, Backspace=CLR, X=EXECUTE, M=MEM ADD.

## Implemented
Full MCS-51 decoder/executor (all 255 defined opcodes; A5H reported as reserved), separate CODE/IRAM/SFR/XRAM spaces, banks, bit addressing, flags (CY/AC/OV/P), stack, Timer 0/1 (modes 0-2), UART TX (TI set immediately), P1 LEDs, PWA service worker.

## Not implemented yet (be aware)
Assembler & editor, debugger page, opcode reference, program library/IndexedDB/HEX import-export, automated tests, manifest/icons, seven-segment peripheral, persistence across restarts.
Emulator limits: no interrupts (RETI only pops PC), timer counter mode/GATE/mode 3 not simulated, no UART RX, MOVX @Ri uses P2 as high address (real hardware behaviour), 128-byte IRAM (indirect >7FH ignored), port reads return latch AND pin inputs.
The CPU core has not yet been run against opcode tests; treat it as unverified until tests exist.
