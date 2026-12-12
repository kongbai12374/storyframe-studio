import { useState } from "react";
import type { Script } from "../api";
import { planShots, shotPrompt } from "../director";

export default function ShotPlan({script, apply}:{
  script:Script;
  apply:(text:string, seconds:number, image:number|null, audio:number|null)=>void;
}) {
  const [limit,setLimit]=useState(10), [h3,setH3]=useState(true), [notes,setNotes]=useState("");
  const shots=planShots(script,limit);
  return <section className="shot-plan">
    <div className="section-title"><h3>分镜导演 · {script.title}</h3>
      <span>{shots.length} 段 · {shots.reduce((n,s)=>n+s.seconds,0)} 秒</span>
    </div>
    <div className="form-row">
      <label>单段上限<select value={limit} onChange={e=>setLimit(Number(e.target.value))}>
        {[5,6,8,10,12,15,20,30].map(n=><option key={n} value={n}>{n} 秒</option>)}
      </select></label>
      <label>提示词风格<select value={h3?"h3":"base"} onChange={e=>setH3(e.target.value==="h3")}>
        <option value="h3">H3 连贯镜头</option><option value="base">通用</option>
      </select></label>
    </div>
    <label>全片统一要求<input maxLength={350} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="角色外观、服装、场景和光线…" /></label>
    <p className="muted small">按分镜拆段，时长向上取整。套用会替换提示词和分镜素材，保持续拍首图。请检查断句及模型时长，提交后才会调用供应商。</p>
    <div className="shot-list">{shots.map((s,i)=>{
      const text=shotPrompt(script,s,h3,notes);
      return <article key={i}>
        <strong>镜 {s.index+1}{s.count>1?" · "+(s.part+1)+"/"+s.count:""}　{s.seconds}s</strong>
        <div><span>{s.description || "待补充画面"}</span>
          <small>{s.dialogue || "无对白"} {Array.from(s.dialogue).length>s.seconds*5 && " · 台词偏长"}</small>
        </div>
        <button type="button" disabled={text.length>4000} onClick={()=>apply(text,s.seconds,s.image_id,s.count===1?s.audio_id:null)}>{text.length>4000?"提示词过长":"套用此段"}</button>
      </article>
    })}</div>
  </section>
}
