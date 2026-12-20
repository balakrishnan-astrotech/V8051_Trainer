// node tests/run-tests.js  -- expected values are hand-computed from the MCS-51 instruction definitions.
const{CPU8051}=require('../js/cpu8051.js'),{assemble,load}=require('../js/assembler.js');
let ok=0,bad=0;const eq=(n,a,b)=>{if(a===b)ok++;else{bad++;console.log('FAIL',n,'got',a,'want',b)}};
const run=(src,pre)=>{const r=assemble(src);if(r.errors.length)throw new Error(src+JSON.stringify(r.errors));const c=new CPU8051();load(c,r);pre&&pre(c);
 for(let i=0;i<20000&&!c.looped&&!c.halt;i++)c.step();return c};
// 1. every opcode: instruction length (operands zero, rel=0, so next PC == length)
const L3=new Set([0x02,0x12,0x10,0x20,0x30,0x43,0x53,0x63,0x75,0x85,0x90,0xD5]);for(let o=0xB4;o<=0xBF;o++)L3.add(o);
const L2=new Set([5,0x15,0x25,0x35,0x45,0x55,0x65,0x24,0x34,0x44,0x54,0x64,0x74,0x94,0x95,0x40,0x50,0x60,0x70,0x80,0x42,0x52,0x62,0x72,0x82,0x92,0xA0,0xA2,0xB0,0xB2,0xC0,0xC2,0xC5,0xD0,0xD2,0xE5,0xF5]);
for(let o=0x76;o<=0x7F;o++)L2.add(o);for(let o=0x86;o<=0x8F;o++)L2.add(o);for(let o=0xA6;o<=0xAF;o++)L2.add(o);for(let o=0xD8;o<=0xDF;o++)L2.add(o);
for(let o=0;o<256;o++){const c=new CPU8051();c.code.set([o,0,0]);
 if(o===0xA5){c.step();eq('A5 reserved',!!c.halt,true);continue}
 if((o&15)===1)continue;if(o===2||o===0x12)c.code[2]=3;if(o===0x22||o===0x32){c.sfr[1]=9;c.iram[8]=1}if(o===0x73)c.dptr=1;
 c.step();eq('len '+o.toString(16),c.pc,L3.has(o)?3:L2.has(o)?2:1)}
{let c=new CPU8051();c.code.set([0x21,0x34]);c.step();eq('AJMP',c.pc,0x134);
 c=new CPU8051();c.code.set([0x31,0x34]);c.step();eq('ACALL pc',c.pc,0x134);eq('ACALL ret',c.iram[8]|(c.iram[9]<<8),2)}
const T=(n,src,f,pre)=>{try{f(run(src,pre))}catch(e){bad++;console.log('FAIL',n,e.message)}};
T('add','MOV A,#25H\nADD A,#35H\nSJMP $',c=>{eq('A',c.A,0x5A);eq('CY',c.CY,0)});
T('add ov','MOV A,#7FH\nADD A,#1\nSJMP $',c=>{eq('A',c.A,0x80);eq('PSW',c.psw,0x45)});
T('add cy','MOV A,#0FFH\nADD A,#1\nSJMP $',c=>{eq('A',c.A,0);eq('PSW',c.psw,0xC0)});
T('subb','CLR C\nMOV A,#10H\nSUBB A,#1\nSJMP $',c=>{eq('A',c.A,0x0F);eq('PSW',c.psw,0x40)});
T('subb ov','CLR C\nMOV A,#80H\nSUBB A,#1\nSJMP $',c=>{eq('A',c.A,0x7F);eq('PSW',c.psw,0x45)});
T('subb borrow','CLR C\nMOV A,#1\nSUBB A,#2\nSJMP $',c=>{eq('A',c.A,0xFF);eq('CY',c.CY,1)});
T('add16','MOV A,#0ABH\nADD A,#55H\nMOV R0,A\nMOV A,#12H\nADDC A,#0FH\nMOV R1,A\nSJMP $',c=>{eq('lo',c.R(0),0);eq('hi',c.R(1),0x22)});
T('mul','MOV A,#0FFH\nMOV B,#0FFH\nMUL AB\nSJMP $',c=>{eq('A',c.A,1);eq('B',c.B,0xFE);eq('flags',c.psw&0x84,4)});
T('div','MOV A,#251\nMOV B,#18\nDIV AB\nSJMP $',c=>{eq('A',c.A,13);eq('B',c.B,17);eq('flags',c.psw&0x84,0)});
T('div0','MOV A,#5\nMOV B,#0\nDIV AB\nSJMP $',c=>eq('OV',c.psw&4,4));
T('da','MOV A,#49H\nADD A,#38H\nDA A\nSJMP $',c=>{eq('A',c.A,0x87);eq('CY',c.CY,0)});
T('da cy','MOV A,#99H\nADD A,#1\nDA A\nSJMP $',c=>{eq('A',c.A,0);eq('CY',c.CY,1)});
T('xram spec','MOV DPTR,#1100H\nMOVX A,@DPTR\nMOV R0,A\nINC DPTR\nMOVX A,@DPTR\nADD A,R0\nINC DPTR\nMOVX @DPTR,A\nHERE: SJMP HERE\nEND',c=>eq('xram',c.xram[0x1102],0x5A),c=>{c.xram[0x1100]=0x25;c.xram[0x1101]=0x35});
T('movx @r0','MOV P2,#12H\nMOV R0,#34H\nMOV A,#99H\nMOVX @R0,A\nSJMP $',c=>eq('xram',c.xram[0x1234],0x99));
T('dptr inc','MOV DPTR,#0FFFFH\nINC DPTR\nSJMP $',c=>eq('dptr',c.dptr,0));
T('dptr carry','MOV DPTR,#00FFH\nINC DPTR\nSJMP $',c=>eq('dptr',c.dptr,0x100));
T('movc','MOV DPTR,#TAB\nMOV A,#2\nMOVC A,@A+DPTR\nSJMP $\nTAB: DB 10H,20H,30H',c=>eq('A',c.A,0x30));
T('movc pc','MOV A,#3\nMOVC A,@A+PC\nSJMP $\nDB 55H,66H',c=>eq('A',c.A,0x66));
T('call','MOV A,#1\nLCALL SUB\nINC A\nSJMP $\nSUB: ADD A,#4\nRET',c=>{eq('A',c.A,6);eq('SP',c.SP,7)});
T('loop','MOV R2,#5\nMOV A,#0\nL: ADD A,#2\nDJNZ R2,L\nSJMP $',c=>{eq('A',c.A,10);eq('R2',c.R(2),0)});
T('cjne','MOV A,#3\nCJNE A,#5,X\nX: SJMP $',c=>eq('CY',c.CY,1));
T('jz','MOV A,#0\nJZ OK\nMOV R7,#1\nOK: SJMP $',c=>eq('R7',c.R(7),0));
T('timer','MOV TMOD,#01H\nMOV TH0,#0FFH\nMOV TL0,#0FEH\nSETB TR0\nL: JNB TF0,L\nSJMP $',c=>{eq('TF0',c.sfr[8]&0x20,0x20);eq('looped',c.looped,true)});
T('port','MOV P1,#0A5H\nSJMP $',c=>eq('P1',c.sfr[0x10],0xA5));
T('push/pop','MOV A,#77H\nPUSH ACC\nMOV A,#0\nPOP ACC\nSJMP $',c=>{eq('A',c.A,0x77);eq('SP',c.SP,7)});
T('swap','MOV A,#0A5H\nSWAP A\nSJMP $',c=>eq('A',c.A,0x5A));
T('bank1','SETB PSW.3\nMOV R0,#55H\nSJMP $',c=>eq('iram8',c.iram[8],0x55));
T('bit ram','SETB 20H.3\nSETB 7FH\nSJMP $',c=>{eq('b',c.iram[0x20],8);eq('b2',c.iram[0x2F],0x80)});
T('rlc','SETB C\nMOV A,#80H\nRLC A\nSJMP $',c=>{eq('A',c.A,1);eq('CY',c.CY,1)});
T('xchd','MOV R0,#30H\nMOV 30H,#12H\nMOV A,#34H\nXCHD A,@R0\nSJMP $',c=>{eq('A',c.A,0x32);eq('m',c.iram[0x30],0x14)});
T('uart','MOV SBUF,#41H\nSJMP $',c=>{eq('tx',c.tx[0],0x41);eq('TI',c.sfr[0x18]&2,2)});
// assembler output
{let r=assemble('ORG 0\nMOV DPTR,#1100H\nHERE: SJMP HERE');eq('asm bytes',r.listing.map(l=>l.bytes.join()).join('|'),'144,17,0|128,254');
 r=assemble('SJMP FAR\nDS 200\nFAR: NOP');eq('range err',r.errors.length,1);
 r=assemble('JZ NOWHERE');eq('missing label',/Undefined/.test(r.errors[0].msg),true);
 r=assemble('MOV A,#1000');eq('imm range',r.errors.length,1);
 r=assemble('FOO A,B');eq('bad mnemonic',r.errors.length,1)}
{const c=new CPU8051();c.sfr[1]=0;c.code.set([0xD0,0x30]);c.step();eq('stack underflow',/underflow/.test(c.halt||''),true)}
console.log(`${ok} passed, ${bad} failed`);process.exit(bad?1:0);
