"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { projectMap } from "@/data/projects";

const thesis=projectMap["diploma-thesis"];
const dynnav=projectMap["dynnav"];
const destinations=[
  {label:"Home",href:"/",keywords:"home panagiota grosdouli overview"},
  {label:"Diploma thesis",href:"/projects/diploma-thesis",keywords:"thesis trajectory prediction methodology experiments models road safety"},
  {label:"Research",href:"/research",keywords:"research robotics perception dynnav navigation recoverability"},
  {label:"Projects",href:"/projects",keywords:"projects thesis dynnav selected research"},
  {label:"Creative",href:"/creative",keywords:"eylo founder books writing music dj creative"},
  {label:"About",href:"/about",keywords:"about biography background"},
  {label:"Curriculum vitae",href:"/cv",keywords:"cv resume skills education degree experience"},
  {label:"Contact",href:"/contact",keywords:"contact email linkedin github"},
];
const knowledge=[
  {title:"Education",href:"/cv",terms:"education university degree integrated master meng diploma studies graduation gpa overall grade",answer:"Panagiota Grosdouli completed a five-year Integrated MEng in Electrical and Computer Engineering at Democritus University of Thrace (2020–2026). Overall grade: 7.58/10."},
  {title:"Diploma thesis",href:"/projects/diploma-thesis",terms:"thesis dissertation topic title road safety vru vulnerable pedestrians cyclists scooter trajectory forecasting",answer:thesis.title+". "+thesis.overview},
  {title:"Thesis grade",href:"/projects/diploma-thesis",terms:"thesis grade mark score",answer:"The diploma thesis was graded 10/10."},
  {title:"Methodology",href:"/projects/diploma-thesis#methodology",terms:"models methodology architectures transformer lstm gru mamba gcn mdn probabilistic deterministic deep learning",answer:thesis.technicalContribution+" Methods include "+thesis.methodology.join("; ")+"."},
  {title:"Evaluation",href:"/projects/diploma-thesis#evaluation",terms:"experiments metrics results ade fde nll error evaluation ablation sampling benchmark performance",answer:"The portfolio documents "+thesis.experiments.join("; ")+". Metrics include "+thesis.metrics.join(", ")+". Numerical benchmark results are not provided on the site."},
  {title:"Industry experience",href:"/cv",terms:"internship ozzie robotics experience work yolo segmentation dataset annotation",answer:"Robotics and Computer Vision Intern at OZZIE Robotics, July–August 2025, in Thessaloniki. Work included dataset preparation, annotation, training and evaluation of a YOLO-based semantic segmentation model for an autonomous delivery robot."},
  {title:"Technical skills",href:"/cv",terms:"skills tools python pytorch opencv ros slam git linux docker programming",answer:"The CV lists Python, PyTorch, OpenCV, NumPy, Pandas, Matplotlib, Git, Linux, Docker, ROS 2, motion planning, SLAM, sensor fusion and trajectory prediction."},
  {title:"DynNav",href:"/research",terms:"dynnav recoverability risk navigation planning replanning escape ros gazebo",answer:dynnav.overview+" "+dynnav.scientificQuestion+" "+dynnav.limitations.join(" ")},
  {title:"Contact",href:"/contact",terms:"email contact linkedin github reach",answer:"Contact information and links to LinkedIn and GitHub are available on the Contact page."}
];
const stop=new Set(["what","is","the","her","your","does","about","tell","me","can","you","a","of","and","in","how","did","she","which","where","was","do","has"]);
function tokens(s:string){return s.toLowerCase().match(/[a-z0-9]+/g)?.filter(x=>!stop.has(x))??[]}
function score(query:string, corpus:string){const words=tokens(corpus);return tokens(query).reduce((sum,t)=>sum+(words.includes(t)?1:0),0)}
export function PortfolioTools(){
  const ref=useRef<HTMLDialogElement>(null);
  const inputRef=useRef<HTMLInputElement>(null);
  const [mode,setMode]=useState<"search"|"ask">("search");
  const [query,setQuery]=useState("");
  const [asked,setAsked]=useState("");
  function openPanel(next:"search"|"ask"){setMode(next);setQuery("");setAsked("");if(!ref.current?.open)ref.current?.showModal();requestAnimationFrame(()=>inputRef.current?.focus())}
  useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();if(ref.current?.open)ref.current.close();else openPanel("search")}};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey)},[]);
  const matches=destinations.filter(item=>!query.trim()||score(query,item.keywords+" "+item.label)>0);
  const answers=knowledge.map(item=>({...item,rank:score(asked,item.terms)})).filter(item=>item.rank>0).sort((a,b)=>b.rank-a.rank).slice(0,2);
  return <div className="portfolio-tools">
    <button type="button" className="tool-launch" onClick={()=>openPanel("search")} aria-label="Search portfolio" title="Search (Ctrl or Cmd + K)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg><kbd>⌘ K</kbd></button>
    <button type="button" className="tool-launch ask-launch" onClick={()=>openPanel("ask")} aria-label="Ask my portfolio" title="Ask my portfolio"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"/></svg></button>
    <dialog ref={ref} className="portfolio-dialog" aria-label="Portfolio search and assistant" onClick={e=>{if(e.target===e.currentTarget)ref.current?.close()}}>
      <div className="portfolio-dialog-inner">
        <div className="portfolio-dialog-head"><span className="tool-tabs"><button type="button" aria-pressed={mode==="search"} onClick={()=>{setMode("search");setQuery("");setAsked("")}}>Search</button><button type="button" aria-pressed={mode==="ask"} onClick={()=>{setMode("ask");setQuery("");setAsked("")}}>Ask my portfolio</button></span><button type="button" className="tool-close" aria-label="Close dialog" onClick={()=>ref.current?.close()}>×</button></div>
        <form onSubmit={e=>{e.preventDefault();if(mode==="ask")setAsked(query.trim());else if(matches[0]){ref.current?.querySelector<HTMLAnchorElement>(".portfolio-result")?.click()}}}>
          <div className="portfolio-query"><input ref={inputRef} value={query} onChange={e=>setQuery(e.target.value)} aria-label={mode==="search"?"Find a page":"Ask a question"} placeholder={mode==="search"?"Find a page…":"Ask about education, thesis or skills…"} maxLength={240}/>{mode==="ask"&&<button type="submit" disabled={!query.trim()}>Ask</button>}</div>
        </form>
        {mode==="search"?<div className="portfolio-results">{matches.length?matches.map(item=><Link className="portfolio-result" key={item.href} href={item.href} onClick={()=>ref.current?.close()}>{item.label}<span aria-hidden="true">↗</span></Link>):<p className="tool-note">No matching page.</p>}</div>:<div className="portfolio-answers" aria-live="polite">
          {!asked?<><p className="tool-note">Local, source-based assistant. Matches documented information; no generative AI or external requests.</p><div className="tool-suggestions">{["What is your thesis about?","What models did you use?","Where did you study?","Tell me about your internship"].map(q=><button type="button" key={q} onClick={()=>{setQuery(q);setAsked(q)}}>{q}</button>)}</div></>:answers.length?answers.map(a=><article key={a.title}><h2>{a.title}</h2><p>{a.answer}</p><Link href={a.href} onClick={()=>ref.current?.close()}>Source: {a.title} ↗</Link></article>):<p className="tool-note">I could not find a documented answer. Please refer to the CV or contact Panagiota directly.</p>}
        </div>}
      </div>
    </dialog>
  </div>
}
