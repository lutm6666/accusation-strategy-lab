const factionGrid = document.querySelector("#faction-grid");
const factionEntries = [
  {name:"鴉教團",theme:"追求毀滅與重生",status:"名稱與主題已確認"},
  {name:"白狐神社",theme:"崇尚荒野",status:"名稱與主題已確認"},
  {name:"門教團",theme:"研究異空間的研究員組成",status:"名稱與主題已確認"},
  {name:"瘋人院",theme:"追逐極致瘋狂世界",status:"名稱與主題已確認"},
  ...Array.from({length:4},(_,i)=>({name:"陣營資料待確認",theme:"等待卡牌或官方資料",status:"待確認"}))
];
factionEntries.forEach((faction,i) => {
  const card = document.createElement("article");
  card.className = "faction-card";
  const confirmed = i < 4;
  card.innerHTML = `<div class="faction-number">FACTION FILE / 0${i+1}</div><h3>${faction.name}</h3><p>${faction.theme}</p><span class="tag ${confirmed ? "inferred" : "pending"}">${faction.status}</span>`;
  factionGrid.appendChild(card);
});

const labels = {home:"研究總覽",factions:"八大陣營",cards:"卡牌資料庫",deck:"牌組研究室",strategy:"對戰策略"};
function showView(name) {
  if (!labels[name]) return;
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === `view-${name}`));
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  document.querySelector("#crumb-current").textContent = labels[name];
  window.scrollTo({top:0,behavior:"smooth"});
}
document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => showView(b.dataset.view)));
document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => showView(b.dataset.go)));

const fields = ["deck-size","copies","draw-count","need-count"].map(id => document.getElementById(id));
const fmt = n => (n * 100).toFixed(1);
function combination(n,k) {
  if (k < 0 || k > n || n < 0) return 0;
  k = Math.min(k,n-k);
  let value = 1;
  for (let i=1;i<=k;i++) value = value * (n-k+i) / i;
  return value;
}
function calculate() {
  const [N,K,n,k] = fields.map(el => Number(el.value));
  const error = document.querySelector("#calc-error");
  const valid = Number.isInteger(N)&&Number.isInteger(K)&&Number.isInteger(n)&&Number.isInteger(k)&&N>0&&K>=0&&K<=N&&n>=0&&n<=N&&k>=1;
  if (!valid) {
    error.textContent = "請確認：牌組張數需大於 0；關鍵卡與抽牌數不可超出牌組；最低需求需為正整數。";
    document.querySelector("#probability").innerHTML = "—<span>%</span>";
    document.querySelector("#probability-detail").textContent = "請修正上方數值";
    document.querySelector("#expected").textContent = "—";
    document.querySelector("#miss").textContent = "—";
    document.querySelector("#prob-bar").style.width = "0%";
    return;
  }
  error.textContent = "";
  const denominator = combination(N,n);
  let missOrLess = 0;
  for (let i=0;i<k;i++) missOrLess += combination(K,i)*combination(N-K,n-i);
  const probability = Math.max(0,Math.min(1,1-missOrLess/denominator));
  const expected = n*K/N;
  document.querySelector("#probability").innerHTML = `${fmt(probability)}<span>%</span>`;
  document.querySelector("#probability-detail").textContent = `${N} 張牌組，${K} 張關鍵卡，抽 ${n} 張時至少取得 ${k} 張`;
  document.querySelector("#expected").textContent = `${expected.toFixed(2)} 張`;
  document.querySelector("#miss").textContent = `${fmt(1-probability)}%`;
  document.querySelector("#prob-bar").style.width = `${fmt(probability)}%`;
}
fields.forEach(el => el.addEventListener("input",calculate));
calculate();