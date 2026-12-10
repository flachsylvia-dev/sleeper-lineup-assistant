const API = "https://api.sleeper.app/v1";
const $ = id => document.getElementById(id);
const state = { user:null, leagues:[], league:null, roster:null, users:[], players:{}, proposal:[], current:[] };
const season = (() => { const d=new Date(); return d.getMonth()>=7 ? d.getFullYear() : d.getFullYear()-1; })();

function show(id, yes=true){ $(id).classList.toggle("hidden",!yes); }
function error(msg){ $("errorBox").textContent=msg; show("errorBox",true); show("successBox",false); }
function clearMessages(){show("errorBox",false);show("successBox",false);}
async function api(path){
  const res=await fetch(`${API}${path}`,{headers:{"Accept":"application/json"}});
  if(!res.ok) throw new Error(`Sleeper API antwortet mit ${res.status}.`);
  return res.json();
}
function fullName(p){return [p?.first_name,p?.last_name].filter(Boolean).join(" ") || p?.full_name || p?.search_full_name || "Unbekannter Spieler";}
function playerInfo(id){return state.players[id] || {player_id:id,full_name:`Spieler ${id}`,position:"—"};}
function pos(p){return p?.fantasy_positions?.[0] || p?.position || "—";}
function team(p){return p?.team || "FA";}
function injury(p){return p?.injury_status || p?.status || "Status unbekannt";}
function playerSortScore(p){
  // Fallback-Heuristik, keine Fantasy-Projektion: Status und NFL-Tiefenrang.
  const status=String(p?.injury_status||"").toLowerCase();
  if(["out","ir","pup","suspended"].includes(status)) return -1000;
  if(status==="doubtful") return -300;
  if(status==="questionable") return -30;
  const depth=Number(p?.depth_chart_order);
  const depthScore=Number.isFinite(depth)&&depth>0 ? Math.max(0,100-12*depth) : 25;
  const active=p?.active===false ? -100 : 0;
  return depthScore+active;
}
function slotAccepts(slot, p){
  const s=slot.toUpperCase(), ps=pos(p).toUpperCase();
  if(["QB","RB","WR","TE","K","DEF"].includes(s)) return ps===s || (s==="DEF"&&ps==="DEF");
  if(s==="FLEX") return ["RB","WR","TE"].includes(ps);
  if(s==="SUPER_FLEX"||s==="SUPERFLEX") return ["QB","RB","WR","TE"].includes(ps);
  if(s==="REC_FLEX") return ["WR","TE"].includes(ps);
  if(s==="WRRB_FLEX") return ["RB","WR"].includes(ps);
  if(s==="IDP_FLEX") return ["DL","LB","DB"].includes(ps);
  if(s==="BN"||s==="IR"||s==="TAXI") return true;
  return false;
}
function optimize(roster, slots){
  const all=(roster.players||[]).map(id=>({id,p:playerInfo(id)}));
  const starterSlots=slots.filter(s=>!["BN","IR","TAXI"].includes(String(s).toUpperCase()));
  const available=all.filter(x=>!["IR","OUT","PUP","SUSPENDED"].includes(String(x.p.injury_status||"").toUpperCase()));
  const picked=new Set(), result=[];
  for(const slot of starterSlots){
    const candidates=available.filter(x=>!picked.has(x.id)&&slotAccepts(slot,x.p));
    candidates.sort((a,b)=>playerSortScore(b.p)-playerSortScore(a.p));
    const choice=candidates[0];
    if(choice){picked.add(choice.id);result.push({slot,id:choice.id,p:choice.p});}
    else result.push({slot,id:null,p:null});
  }
  return result;
}
function rowHTML(slot,id,p,tag=""){
  const empty=!id;
  const name=empty?"Offener Slot":fullName(p);
  const sub=empty?"Kein passender Spieler im Kader":`${pos(p)} · ${team(p)} · ${injury(p)}`;
  return `<div class="player-row ${empty?"empty-slot":""}"><div class="slot">${escapeHtml(slot)}</div><div><div class="player-name">${escapeHtml(name)}</div><div class="player-sub">${escapeHtml(sub)}</div></div><div class="player-tag">${escapeHtml(tag|| (p?.depth_chart_order?`Depth ${p.depth_chart_order}`:""))}</div></div>`;
}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function render(){
  const r=state.roster, slots=state.league.roster_positions||[];
  const starters=state.current;
  const benchIds=(r.players||[]).filter(id=>!starters.some(s=>s.id===id));
  $("starterCount").textContent=starters.filter(x=>x.id).length;
  $("benchCount").textContent=benchIds.length;
  $("rosterCount").textContent=(r.players||[]).length;
  $("scoringChip").textContent=state.league.scoring_settings?.rec===1?"PPR":state.league.scoring_settings?.rec===0.5?"Half PPR":"Scoring";
  $("currentLineup").innerHTML=starters.map(x=>rowHTML(x.slot,x.id,x.id?playerInfo(x.id):null)).join("");
  const proposal=state.proposal;
  $("recommendedLineup").innerHTML=proposal.map(x=>rowHTML(x.slot,x.id,x.p,x.p?.depth_chart_order?`Depth ${x.p.depth_chart_order}`:"")).join("");
  const old=starters.map(x=>({slot:x.slot,id:x.id}));
  const changes=[];
  for(const next of proposal){
    const before=old.find(x=>x.slot===next.slot);
    if((before?.id||null)!==(next.id||null)){
      changes.push(`<div>• <b>${escapeHtml(next.slot)}</b>: ${escapeHtml(before?.id?fullName(playerInfo(before.id)):"leer")} → <b>${escapeHtml(next.id?fullName(next.p):"leer")}</b></div>`);
    }
  }
  $("changes").innerHTML=changes.length?`<b>${changes.length} mögliche Änderung(en)</b>${changes.join("")}`:"<b>Keine Änderungen vorgeschlagen.</b>";
  show("changes",true);
  $("confirmBtn").disabled=false;
}
async function loadUser(){
  clearMessages(); show("leagueSection",false);show("rosterSection",false);show("emptyState",false);
  $("loadBtn").disabled=true;$("loadBtn").textContent="Lädt…";
  try{
    const username=$("username").value.trim();
    if(!username) throw new Error("Bitte gib deinen Sleeper-Benutzernamen ein.");
    const user=await api(`/user/${encodeURIComponent(username)}`);
    if(!user?.user_id) throw new Error(`Sleeper-Benutzer „${username}“ wurde nicht gefunden.`);
    state.user=user;
    const leagues=await api(`/user/${user.user_id}/leagues/nfl/${season}`);
    state.leagues=Array.isArray(leagues)?leagues:[];
    $("welcome").textContent=user.display_name||user.username||username;
    $("statusText").textContent=state.leagues.length?`${state.leagues.length} NFL-Liga(en) für ${season} gefunden.`:`Keine NFL-Liga für die Saison ${season} gefunden.`;
    $("seasonChip").textContent=`NFL ${season}`;
    if(!state.leagues.length){show("leagueSection",true);$("leagueSelect").innerHTML="<option>Keine Liga gefunden</option>";return;}
    $("leagueSelect").innerHTML=state.leagues.map((l,i)=>`<option value="${i}">${escapeHtml(l.name||"Sleeper Liga")} · ${l.total_rosters||"?"} Teams</option>`).join("");
    show("leagueSection",true);
    await loadLeague(0);
  }catch(e){error(e.message||"Verbindung fehlgeschlagen.");show("emptyState",true);}
  finally{$("loadBtn").disabled=false;$("loadBtn").textContent="Verbinden";}
}
async function loadLeague(index){
  clearMessages();const league=state.leagues[Number(index)];if(!league)return;
  state.league=league;
  try{
    $("leagueMeta").textContent=`${league.status||"Status unbekannt"} · ${league.total_rosters||"?"} Teams · ${league.settings?.playoff_week_start?"Playoffs ab Woche "+league.settings.playoff_week_start:""}`;
    const [rosters,users]=await Promise.all([api(`/league/${league.league_id}/rosters`),api(`/league/${league.league_id}/users`)]);
    state.users=users||[];
    const roster=(rosters||[]).find(r=>String(r.owner_id)===String(state.user.user_id));
    if(!roster) throw new Error("Dein Team wurde in dieser Liga nicht gefunden.");
    state.roster=roster;
    // Sleeper's player directory is large; cache it in-memory for this session only.
    $("statusText").textContent="Lade Spielerdaten…";
    state.players=await api("/players/nfl");
    const slots=league.roster_positions||[];
    const starters=(roster.starters||[]).filter(id=>id&&id!=="0");
    // Match actual starter IDs to slot sequence; Sleeper provides slots in the same order.
    let starterIndex=0;
    state.current=slots.filter(s=>!["BN","IR","TAXI"].includes(String(s).toUpperCase())).map(slot=>({slot,id:starters[starterIndex++]||null}));
    state.proposal=optimize(roster,slots);
    $("statusText").textContent=`${league.name||"Liga"} · Kader geladen.`;
    show("rosterSection",true);show("emptyState",false);render();
  }catch(e){error(e.message||"Liga konnte nicht geladen werden.");}
}
function manualConfirm(){
  const lines=state.proposal.map(x=>`${x.slot}: ${x.id?fullName(x.p):"leer"}`);
  const text=`Sleeper Lineup Assistant – Vorschlag für ${state.league?.name||"deine Liga"}\n\n${lines.join("\n")}\n\nBitte Änderungen manuell in Sleeper übernehmen.`;
  const blob=new Blob([text],{type:"text/plain"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="sleeper-lineup-vorschlag.txt";a.click();URL.revokeObjectURL(url);
  $("successBox").textContent="Dein Vorschlag wurde als Checkliste exportiert. Öffne Sleeper und übernimm die Änderungen dort manuell.";
  show("successBox",true);
}
$("loadBtn").addEventListener("click",loadUser);
$("leagueSelect").addEventListener("change",e=>loadLeague(e.target.value));
$("refreshBtn").addEventListener("click",()=>loadLeague($("leagueSelect").value));
$("confirmBtn").addEventListener("click",manualConfirm);
if("serviceWorker" in navigator && location.protocol==="https:") navigator.serviceWorker.register("./sw.js").catch(()=>{});
