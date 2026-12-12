import {useState, useRef} from "react";
import {useNavigate} from "react-router-dom";
import {api, Script, key} from "../api";
import {ErrorBox} from "../components";

export default function DirectorAssistant({script,dirty}:{script:Script;dirty:boolean}) {
  const [request,setRequest]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const submitted=useRef({body:"",key:""});
  const navigate=useNavigate();
  const synopsis=[
    "根据导演要求输出完整新版分镜，保留未要求变更的剧情。不要生成素材ID。",
    "导演要求："+request.trim(),
    "片名："+script.title,
    ...script.scenes.map((s,i)=>[i+1+"镜",s.duration+"秒",s.description,s.dialogue].join(" / ")),
  ].join("\n");
  const long=script.scenes.filter(s=>Array.from(s.dialogue).length>5*s.duration).length;
  const missing=script.scenes.filter(s=>!s.image_id).length;
  async function submit() {
    setBusy(true); setError("");
    const body=JSON.stringify([synopsis,script.style]);
    if(submitted.current.body!==body) submitted.current={body,key:key()};
    try {
      const result=await api<{id:number}>("jobs/","POST",{
        kind:"llm",synopsis,style:script.style,idempotency_key:submitted.current.key
      });
      navigate("/jobs/"+result.id);
    } catch(e){ setError((e as Error).message); setBusy(false); }
  }
  return <details className="shot-plan">
    <summary>AI 导演助手 · {long} 镜台词偏长 · {missing} 镜未配图</summary>
    <p className="muted small">输入修改要求，查看发送给模型的分镜文本。生成独立草稿，保留原剧本，新稿需重新关联素材。</p>
    <label>导演要求<textarea rows={2} value={request} maxLength={600} onChange={e=>setRequest(e.target.value)}
      placeholder="把第三镜改成近景，保留对白，结尾留 2 秒空镜…" /></label>
    <details><summary>查看请求文本 · {synopsis.length} / 4000</summary>
      <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{synopsis}</pre>
    </details>
    <ErrorBox error={error}/>
    <button disabled={busy||dirty||!script.id||!request.trim()||synopsis.length>4000} onClick={submit}>
      {busy?"提交中…":dirty||!script.id?"请先保存当前剧本":synopsis.length>4000?"请缩短分镜或要求":"确认生成新稿 · 1 次模型请求，可能计费"}
    </button>
  </details>
}
