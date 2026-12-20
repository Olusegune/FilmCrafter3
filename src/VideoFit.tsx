import { useState } from "react";
import { Sheet } from "./Sheet";
import catalog from "./video-capabilities.json";
import { VideoDirectorPanel } from "./VideoDirectorPanel";

export function VideoFit({close,dir}:{close:()=>void;dir?:string}) {
  const [duration, seconds] = useState(3);
  const [refs, count] = useState(0);
  const [end, requireEnd] = useState(false);
  const valid = Number.isInteger(duration) && duration>0 && Number.isInteger(refs) && refs>=0;
  return <Sheet label="Video Director" className="ac" onDismiss={close}>
    <div className="vs-head"><h2>Video Director</h2><button className="btn" onClick={close}>Close</button></div>
    {dir && <VideoDirectorPanel dir={dir}/>}
    <h3>Try a take</h3>
    <p>Compare a take you are planning against the providers' saved specifications. This checks three constraints only. Availability and billing in FilmCrafter are unverified.</p>
    <div className="ac-grid">
      <label>Seconds per take<input className="text-input" type="number" min={1} value={Number.isNaN(duration)?"":duration} onChange={e=>seconds(e.target.valueAsNumber)}/></label>
      <label>Extra reference images<input className="text-input" type="number" min={0} value={Number.isNaN(refs)?"":refs} onChange={e=>count(e.target.valueAsNumber)}/></label>
      <label><input type="checkbox" checked={end} onChange={e=>requireEnd(e.target.checked)}/> Require last frame</label>
    </div>
    {!valid ? <p role="alert">Enter whole seconds above zero and a nonnegative reference count.</p> :
    <ul className="ac-beats" aria-live="polite">{catalog.models.map(m=>{
      const reasons = [
        (duration<m.duration[0] || duration>m.duration[1]) && m.duration.join("–")+"s required",
        refs>m.reference_images && "Maximum extra images "+m.reference_images,
        end && !m.last_frame && "No last frame"
      ].filter(Boolean);
      return <li className="ac-beat" key={m.provider+m.model}><b>{m.label} · {m.provider}</b> — {m.status} · {m.checked}
        <p>{reasons.length ? reasons.join(" · ") : "Matches the three inputs"}</p>
        {!reasons.length && <p>Snapshot estimate per take · {Object.entries(m.price_per_second_usd).map(([res,price])=>res+" $"+(Number(price)*duration).toFixed(3)).join(" / ")}</p>}
        <small>{m.source}</small>
      </li>;
    })}</ul>}
  </Sheet>;
}
