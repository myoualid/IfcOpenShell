import{a as z,b as j,c as w,d as C}from"./chunk-AKN76F33.js";var n=s=>s.replace(/[&<>"]/g,b=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[b]);function D(s,b,l={}){let x=l.limits??{deflection:250,drift:300},S=s.units.force==="N"?1e3:1,o=S===1e3?"kN":s.units.force,i=(t,e=1)=>t===void 0||!Number.isFinite(t)?"\u2013":(Math.abs(t/S)<.5*10**-e?0:t/S).toLocaleString("en",{minimumFractionDigits:e,maximumFractionDigits:e}),a=(t,e=1)=>t.toLocaleString("en",{minimumFractionDigits:e,maximumFractionDigits:e}),L=t=>s.cases.find(e=>e.id===t)?.name??s.combinations.find(e=>e.id===t)?.name??"",p=(t,e,r=new Set)=>`<table><thead><tr>${t.map((c,m)=>`<th${r.has(m)?' class="n"':""}>${c}</th>`).join("")}</tr></thead><tbody>${e.map(c=>`<tr>${c.map((m,k)=>`<td${r.has(k)?' class="n"':""}>${m}</td>`).join("")}</tr>`).join("")}</tbody></table>`,h=(t,e)=>new Set(Array.from({length:e-t+1},(r,c)=>t+c)),y=z(s,b,x),f=y.filter(t=>t.status!=="ok"&&t.status!=="no result"),g=y.filter(t=>t.utilisation!==null).sort((t,e)=>e.utilisation-t.utilisation)[0],$=w(s,b).sort((t,e)=>t.name.localeCompare(e.name,"en",{numeric:!0})),T=t=>$.reduce((e,r)=>e+(r.cases[t]?.ForceZ??0),0),d=j(s),M=d.reduce((t,e)=>t+e.mass,0),U=s.combinations.filter(t=>t.purpose==="ULS").map(t=>t.id),u=new Map;for(let t of b.filter(e=>U.includes(e.for)))for(let e of C(s,t)){let r=e.line.join(","),c=u.get(r)??{name:e.name,line:e.line,levels:{}};for(let[m,k]of Object.entries(e.levels))c.levels[m]=Math.min(c.levels[m]??1/0,k);u.set(r,c)}let v=[...new Set([...u.values()].flatMap(t=>Object.keys(t.levels)))].sort((t,e)=>Number(e)-Number(t)),N=t=>t.status==="ok"?'<span class="ok">OK</span>':t.status==="no result"?"\u2013":`<span class="fail">${t.status}</span>`,F=t=>["ForceX","ForceY","ForceZ","MomentX","MomentY","MomentZ"].map(e=>i(t?.[e])),A=l.date??new Date().toISOString().slice(0,10),O=`
<header>
	<div class="eyebrow">Structural calculation report</div>
	<h1>${n(l.project||s.name||"Analysis model")}</h1>
	<div class="meta">${n(s.name)} \xB7 ${n(A)} \xB7 ${n(l.method??"Linear static analysis, first order")}</div>
</header>

<section class="summary">
	<div><b>${s.members.filter(t=>t.kind==="curve").length}</b><span>curve members</span></div>
	<div><b>${s.nodes.length}</b><span>nodes, ${$.length} supports</span></div>
	<div><b>${s.cases.length} / ${s.combinations.length}</b><span>load cases / combinations</span></div>
	<div><b>${g?a(g.utilisation,2):"\u2013"}</b><span>highest utilisation${g?`, ${n(g.name)}`:""}</span></div>
	<div><b class="${f.length?"fail":"ok"}">${f.length}</b><span>members that fail a check</span></div>
	<div><b>${a(M/1e3,1)} t</b><span>steel of the curve members</span></div>
</section>

<h2>1. Model and method</h2>
<p>The analysis model <i>${n(s.name)}</i> (${n(s.type)}) comes from the IFC file. Units of the file: ${n(s.units.force)}, ${n(s.units.length)}. Forces in this report: ${o}, moments in ${o}\xB7m.</p>
<p>${n(l.method??"Linear static analysis, first order")}. The utilisation is that of the cross-section only: N/N<sub>pl</sub> + M<sub>y</sub>/M<sub>pl,y</sub> + M<sub>z</sub>/M<sub>pl,z</sub> with \u03B3<sub>M0</sub> = 1.0, from the plastic moduli of the profile. <b>Buckling, lateral torsional buckling, shear and connections are not checked.</b> Deflection: span / ${x.deflection} relative to the ends of a beam; drift: height / ${x.drift} of a column, in the SLS combinations.</p>
${l.warnings?.length?`<div class="warn"><b>What the analysis left out</b><ul>${l.warnings.map(t=>`<li>${n(t)}</li>`).join("")}</ul></div>`:""}

<h2>2. Load cases</h2>
${p(["Load case","Action type","Action source","Self weight","Loads"],s.cases.map(t=>[n(t.name),n(t.actionType.toLowerCase().replaceAll("_"," ")),n(t.actionSource.toLowerCase().replaceAll("_"," ")),t.selfWeight?t.selfWeight.join(", "):"\u2013",String(s.loads.filter(e=>e.cases.includes(t.id)).length)]),new Set([4]))}

<h2>3. Load combinations</h2>
${p(["Combination","Purpose","Factors"],s.combinations.map(t=>[n(t.name),n(t.purpose||"\u2013"),Object.entries(t.factors).map(([e,r])=>`${r} \xD7 ${n(L(e))}`).join(" + ")]))}

<h2>4. Member checks</h2>
<p>${f.length?`<span class="fail">${f.length} members fail a check.</span>`:'<span class="ok">All members pass the checks.</span>'} The members in the order of their utilisation.</p>
${p(["Member","Role","Section","L (m)",`N<sub>c</sub> (${o})`,`N<sub>t</sub> (${o})`,`M<sub>y</sub> (${o}\xB7m)`,`M<sub>z</sub> (${o}\xB7m)`,"Utilisation","Combination","L/\u03B4, h/\u03B4","Status"],y.slice().sort((t,e)=>(e.utilisation??-1)-(t.utilisation??-1)).map(t=>[n(t.name),t.role,n(t.section),a(t.length,2),i(t.compression),i(t.tension),i(t.momentY),i(t.momentZ),t.utilisation===null?"\u2013":`<span class="${t.utilisation>1?"fail":""}">${a(t.utilisation,2)}</span>`,n(L(t.utilisationFrom).split(":")[0]??""),t.ratio===null?"\u2013":t.ratio===1/0?"\u221E":`${Math.round(t.ratio)} (\u2265 ${t.limit})`,N(t)]),h(3,8))}

<h2>5. Support reactions</h2>
<p>The forces of the supports on the structure, global axes, in ${o}. The last row is the sum of each load case: it is equal to the load of the case.</p>
${p(["Support","X, Y, Z (m)",...s.cases.map(t=>`F<sub>z</sub> ${n(t.name.split(" ")[0]??"")}`),"F<sub>z</sub> max ULS","F<sub>z</sub> min ULS","F<sub>z</sub> max SLS"],[...$.map(t=>[n(t.name),t.at.map(e=>a(e,2)).join(", "),...s.cases.map(e=>i(t.cases[e.id]?.ForceZ)),i(t.max.ULS?.ForceZ),i(t.min.ULS?.ForceZ),i(t.max.SLS?.ForceZ)]),["<b>Sum</b>","",...s.cases.map(t=>`<b>${i(T(t.id))}</b>`),"","",""]],h(2,s.cases.length+4))}
<h3>Largest values of each support, ULS</h3>
${p(["Support",...["F<sub>x</sub>","F<sub>y</sub>","F<sub>z</sub>"].map(t=>`${t} (${o})`),...["M<sub>x</sub>","M<sub>y</sub>","M<sub>z</sub>"].map(t=>`${t} (${o}\xB7m)`)],$.flatMap(t=>[[`${n(t.name)} max`,...F(t.max.ULS)],[`${n(t.name)} min`,...F(t.min.ULS)]]),h(1,6))}

${u.size?`<h2>6. Load takedown</h2>
<p>The axial force at the bottom of each column, at the level of its top: the most compression of the ULS combinations, in ${o}. Compression is negative.</p>
${p(["Column line","X, Y (m)",...v.map(t=>`+${a(Number(t),2)} m`)],[...u.values()].map(t=>[n(t.name),t.line.map(e=>a(e,2)).join(", "),...v.map(e=>i(t.levels[e]))]),h(2,v.length+1))}`:""}

<h2>${u.size?7:6}. Take-off</h2>
${p(["Section","Material","Count","Length (m)","Mass (kg)","Paint (m\xB2)"],[...d.map(t=>[n(t.section),n(t.material),String(t.count),a(t.length,1),a(t.mass,0),a(t.paint,1)]),["<b>Total</b>","",String(d.reduce((t,e)=>t+e.count,0)),a(d.reduce((t,e)=>t+e.length,0),1),`<b>${a(M,0)}</b>`,a(d.reduce((t,e)=>t+e.paint,0),1)]],h(2,5))}
<footer>Made by Bonsai Web Structural from the IFC file. A preliminary check: an engineer reviews it before use.</footer>`;return`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${n(l.project||s.name||"Structural report")}</title>
<style>
	@page { size: A4; margin: 16mm 14mm; }
	body { font: 10pt/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: #1d2125; margin: 0 auto; max-width: 1000px; padding: 24px; }
	header { border-bottom: 2px solid #1d2125; padding-bottom: 10px; margin-bottom: 16px; }
	.eyebrow { text-transform: uppercase; letter-spacing: .08em; font-size: 8pt; color: #5c6370; }
	h1 { font-size: 20pt; margin: 2px 0; }
	h2 { font-size: 12pt; margin: 22px 0 6px; border-bottom: 1px solid #ccd0d5; padding-bottom: 3px; break-after: avoid; }
	h3 { font-size: 10pt; margin: 14px 0 4px; }
	.meta, footer { color: #5c6370; font-size: 9pt; }
	footer { margin-top: 24px; border-top: 1px solid #ccd0d5; padding-top: 6px; }
	.summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
	.summary div { border: 1px solid #ccd0d5; border-radius: 6px; padding: 8px 10px; display: flex; flex-direction: column; }
	.summary b { font-size: 15pt; }
	.summary span { color: #5c6370; font-size: 8.5pt; }
	table { border-collapse: collapse; width: 100%; font-size: 8.5pt; margin: 4px 0 8px; }
	th, td { border-bottom: 1px solid #e3e6ea; padding: 3px 6px; text-align: left; vertical-align: top; }
	th { background: #f3f4f6; font-weight: 600; }
	tr { break-inside: avoid; }
	.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.ok { color: #2b8a3e; font-weight: 600; }
	.fail { color: #c92a2a; font-weight: 600; }
	.warn { border-left: 3px solid #e8590c; background: #fff4e6; padding: 6px 10px; margin: 8px 0; }
	.warn ul { margin: 4px 0 0; padding-left: 18px; }
</style></head><body>${O}</body></html>
`}export{D as structuralReport};
