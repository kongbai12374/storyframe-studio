import {api, Asset} from "./api";

export async function saveTail(source: HTMLVideoElement, id:number) {
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  function wait(event:string) {
    return new Promise<void>((resolve, reject)=>{
      const timer = window.setTimeout(fail, 30000);
      function finish() {
        window.clearTimeout(timer);
        video.removeEventListener(event,ok);
        video.removeEventListener("error",fail);
      }
      function ok(){finish(); resolve()}
      function fail(){finish(); reject(new Error("读取末帧失败，请确认浏览器能播放成片后重试。"))}
      video.addEventListener(event,ok);
      video.addEventListener("error",fail);
    });
  }
  try {
    const ready=wait("loadedmetadata");
    video.src = source.currentSrc || source.src;
    await ready;
    if (!Number.isFinite(video.duration) || !video.videoWidth) throw new Error("视频时长或尺寸无效");
    const seek=wait("seeked");
    video.currentTime=Math.max(0,video.duration-0.01);
    await seek;
    const canvas=document.createElement("canvas");
    const scale=Math.min(1,1920/Math.max(video.videoWidth,video.videoHeight));
    canvas.width=Math.round(video.videoWidth*scale);
    canvas.height=Math.round(video.videoHeight*scale);
    const ctx=canvas.getContext("2d");
    if(!ctx) throw new Error("浏览器不支持提取画面");
    ctx.drawImage(video,0,0,canvas.width,canvas.height);
    const file=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",0.94));
    if(!file) throw new Error("末帧编码失败");
    const data=new FormData();
    data.append("file",file,"shot-"+id+"-tail.jpg");
    data.append("tags","续拍、末帧、任务"+id);
    return await api<Asset>("assets/","POST",data);
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}
