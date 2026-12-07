const vm=require('vm'),fs=require('fs');const ctx={console,Math};vm.createContext(ctx);
const run=f=>vm.runInContext(fs.readFileSync('../src/js/'+f,'utf8').replace(/^'use strict';/,'')+'\n;this.__g={ZONES,AREAS,NPCS,MOBS,QUESTS,RARES,WAYSTONES,ZONE_EVENTS,WORLD_BOSSES,DUNGEONS}',ctx);
run('data.js');run('data2.js');
const snap={};for(const k of ['ZONES','AREAS','NPCS','MOBS','QUESTS','RARES','WAYSTONES','ZONE_EVENTS'])snap[k]=new Set(Object.keys(ctx.__g[k]));
const src=fs.readFileSync('../src/js/zones2.js','utf8');
for(const k of Object.keys(snap)){const re=new RegExp('\\b([a-z0-9_]+):\\s*\\{','g');}
run('zones2.js');
const g=ctx.__g;
// collisions: keys whose zone changed
for(const k of snap.AREAS) if(!g.AREAS[k]) console.log('area removed',k);
for(const [n,obj] of Object.entries({NPCS:g.NPCS,MOBS:g.MOBS,AREAS:g.AREAS})) for(const k of snap[n]) if(src.match(new RegExp('\\n\\s+'+k+': \\{'))) console.log('collision?',n,k);
// quest refs
for(const [k,q] of Object.entries(g.QUESTS)){ for(const r of ['giver','turnin']) if(!g.NPCS[q[r]]) console.log('quest',k,r,q[r]); if(q.mob&&!g.MOBS[q.mob]) console.log('quest mob',k,q.mob); if(q.area&&!g.AREAS[q.area]) console.log('quest area',k,q.area); for(const r of q.req||[]) if(!g.QUESTS[r]) console.log('req',k,r);}
for(const [k,a] of Object.entries(g.AREAS)){ for(const s of a.spawns||[]) if(!g.MOBS[s[0]]) console.log('spawn',k,s[0]); if(a.boss&&!g.MOBS[a.boss[0]]) console.log('boss',k,a.boss[0]); for(const p of a.packs||[]) for(const t of p.types) if(!g.MOBS[t]) console.log('pack',k,t);}
for(const [k,r] of Object.entries(g.RARES)) if(!g.MOBS[r.type]||!g.AREAS[r.area]) console.log('rare',k);
for(const [k,r] of Object.entries(g.WORLD_BOSSES)) if(!g.MOBS[r.type]||!g.AREAS[r.area]||(r.adds&&!g.MOBS[r.adds])) console.log('wb',k);
for(const [k,r] of Object.entries(g.ZONE_EVENTS)) if(!g.AREAS[r.area]||r.types.some(t=>!g.MOBS[t])) console.log('ev',k);
for(const [k,m] of Object.entries(g.MOBS)) { if(m.adds&&!g.MOBS[m.adds]) console.log('adds',k,m.adds); if(!fs.existsSync('../../../docs/emberfall/art/'+m.art)) console.log('art',k,m.art);}
for(const [k,m] of Object.entries(g.NPCS)) { if(m.art&&!fs.existsSync('../../../docs/emberfall/art/'+m.art)) console.log('npcart',k,m.art); if(m.portrait&&!fs.existsSync('../../../docs/emberfall/art/'+m.portrait)) console.log('portrait',k,m.portrait);}
console.log('dungeons',g.DUNGEONS.join(','));
for(const d of ['eclipse','obsidian','rime']) console.log(d,Object.values(g.AREAS).filter(a=>a.zone===d).length,Object.values(g.AREAS).filter(a=>a.zone===d&&a.boss).map(a=>a.boss[0]+':'+a.boss[1]).join(' '));
