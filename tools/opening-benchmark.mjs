// Exact combinatorics; not a duel or a win-rate estimator.
import fs from 'node:fs';
const raw=fs.readFileSync(new URL('../data/catalog.js',import.meta.url),'utf8');
const cards=JSON.parse(raw.trim().replace(/^globalThis\.ACC_CARDS\s*=\s*/,'').replace(/;$/,''));
const byId=new Map(cards.map(c=>[c.id,c]));
const fixed=c=>c.type==='教主'||c.type==='儀式';
function official(f){const a=cards.filter(c=>c.faction===f);if(a.length!==24||a.filter(c=>c.type==='教主').length!==1||a.filter(c=>c.type==='儀式').length!==3)throw Error('非原裝教團：'+f);return a.filter(c=>!fixed(c));}
function build(main,sub,ids){official(main);official(sub);if(main===sub||ids.length!==20||new Set(ids).size!==20)throw Error('主副須不同，且需要20張不重複的一般牌');return ids.map((id,i)=>{const c=byId.get(id);if(!c||fixed(c)||![i<12?main:sub,'放逐者'].includes(c.faction))throw Error('第 '+(i+1)+' 張不合構築：'+id);return c;});}
function C(n,k){if(k<0||k>n)return 0;let v=1;for(let i=1;i<=k;i++)v=v*(n-i+1)/i;return Math.round(v);}
const goals={follower:c=>c.type==='信徒',location:c=>c.type==='地點',bridge:c=>c.type==='地點'&&c.locationType==='橋',printedVolume3:c=>c.type==='信徒'&&c.volume>=3,nature:c=>c.symbols.includes('自然'),medicine:c=>c.symbols.includes('醫藥'),taboo:c=>c.symbols.includes('禁忌'),wither:c=>c.symbols.includes('凋零'),ash:c=>c.symbols.includes('灰燼')};
function measure(a){const byGoal=Object.fromEntries(Object.entries(goals).map(([key,p])=>{const count=a.filter(p).length;return [key,{count,initial:1-C(20-count,3)/C(20,3),afterSingleGoalMulligan:1-C(20-count,6)/C(20,6)}];}));const f=byGoal.follower.count,l=byGoal.location.count;return {...byGoal,followerAndLocation:{initial:1-(C(20-f,3)+C(20-l,3)-C(20-f-l,3))/C(20,3)}};}
const [main,sub,...ids]=process.argv.slice(2);
if(!main||!sub)throw Error('用法：node tools/opening-benchmark.mjs 主教團 副教團 [12 個主卡號] [8 個副卡號]');
console.log(JSON.stringify({main,sub,metric:'exact opening access, not match win rate',winRate:null,prebuilt:measure(official(main)),custom:measure(build(main,sub,ids)),scope:'調度前只算三張隨機一般牌；示範調度是在首三張全沒指定目標時只換那三張、不換儀式，因此相當於查看六張不重複一般牌。不處理卡牌開局特效、對手互動或勝利。'},null,2));
