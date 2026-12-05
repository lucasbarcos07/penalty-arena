import { simulatePenalty, basicKeeperDecision, KICK_TIME, estimateFlightTime, type ShotInput, type KeeperInput } from '../src/index';
// Script de calibración: imprime resultados de tiros típicos. Uso: npx tsx scripts/probe.ts
const nk: KeeperInput = { diveTime: null, dirU: 0, dirV: 0 };
const show = (label: string, shot: ShotInput, keeper: KeeperInput = nk, seed = 1) => {
  const r = simulatePenalty(shot, keeper, seed);
  console.log(label.padEnd(30), r.outcome.padEnd(5), 'at', r.decidedAt.toFixed(3), 'gp', r.goalPlanePoint && [r.goalPlanePoint.x.toFixed(2), r.goalPlanePoint.y.toFixed(2)].join(','), r.events.map(e=>e.type).join('>'));
};
show('center mid', { aimU: 0, aimV: 0.5, power: 0.5, curve: 0 });
show('right low', { aimU: 0.8, aimV: 0.1, power: 0.6, curve: 0 });
show('top left', { aimU: -0.9, aimV: 0.9, power: 0.7, curve: 0 });
show('wide', { aimU: 1.3, aimV: 0.5, power: 0.5, curve: 0 });
show('over', { aimU: 0, aimV: 1.3, power: 0.5, curve: 0 });
show('overpower', { aimU: 0, aimV: 0.8, power: 1, curve: 0 });
show('post', { aimU: 1.02, aimV: 0.5, power: 0.4, curve: 0 });
show('curve R', { aimU: 0, aimV: 0.5, power: 0.5, curve: 1 });
show('center vs stand', { aimU: 0, aimV: 0.5, power: 0.5, curve: 0 }, nk);
console.log('flight 0.5', estimateFlightTime(0.5), 'flight 0', estimateFlightTime(0), 'flight1', estimateFlightTime(1));
// keeper right timing
for (const dt of [-0.6,-0.4,-0.3,0,0.2,0.3,0.4,0.5]) show('save R low dt'+dt, { aimU: 0.7, aimV: 0.15, power: 0.5, curve: 0 }, { diveTime: KICK_TIME + dt, dirU: 0.75, dirV: 0.1 });
for (const dt of [-0.2,-0.1,0,0.1]) show('corner TR dt'+dt, { aimU: 0.95, aimV: 0.95, power: 0.6, curve: 0 }, { diveTime: KICK_TIME + dt, dirU: 1, dirV: 1 });
// practice stats
let g=0,s=0,m=0; const N=2000;
for (let i=0;i<N;i++){ const sh={aimU:(i%7-3)/3*0.85, aimV:((i*13)%5)/5, power:0.4+((i*7)%6)/10, curve:0}; const r=simulatePenalty(sh, basicKeeperDecision(i*31+7), i); if(r.outcome==='goal')g++; else if(r.outcome==='save')s++; else m++; }
console.log('practice goal%', g/N, 'save%', s/N, 'miss%', m/N);
