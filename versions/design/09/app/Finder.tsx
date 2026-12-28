"use client";
import {useEffect, useMemo, useRef, useState} from "react";
import {CalendarDays, ChevronRight, Search, X, Wallet, NotebookPen, UserRoundPlus, Command} from "lucide-react";
import {Avatar, Dialog, useApp} from "./common";
import {local, lessonFormat, money} from "../lib/shared";
import {studentDirectory,matchesSearch,searchLessons} from "../lib/desk";
import {EmotionCat} from "./EmotionCat";

export function SearchKeys(){
 const [apple,setApple]=useState(false);
 useEffect(()=>{setApple(/Mac|iPhone|iPad/.test(navigator.platform))},[]);
 return <kbd aria-hidden="true">{apple?<Command/>:"Ctrl"} K</kbd>;
}

export function useFinderShortcut(allowed:boolean, open:()=>void) {
  useEffect(()=>{
    if(!allowed)return;
    const listen=(e:KeyboardEvent)=>{
      if(e.defaultPrevented || e.isComposing || e.altKey || !(e.ctrlKey||e.metaKey) ||
        e.shiftKey || e.code!=="KeyK" || document.querySelector("dialog[open]"))return;
      e.preventDefault();
      open();
    };
    document.addEventListener("keydown",listen);
    return ()=>document.removeEventListener("keydown",listen);
  },[allowed,open]);
}

export function Finder(){
 const {s,show,go}=useApp();
 const [query,update]=useState("");
 const input=useRef<HTMLInputElement>(null);
 const directory=useMemo(()=>studentDirectory(s),[s]);
 const students=directory.filter(d=>matchesSearch(query,d.searchText));
 const lessons=searchLessons(s,query);
 useEffect(()=>{input.current?.focus({preventScroll:true})},[]);
 const actions=[
   ["create","Назначить урок", CalendarDays],
   ["pay","Внести оплату",Wallet],
   ["student","Добавить ученика",UserRoundPlus],
 ] as const;
 return <Dialog title="Быстрый поиск">
   <div className="finder" onKeyDown={e=>{
     if(e.nativeEvent.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
     if(e.key!=="ArrowDown"&&e.key!=="ArrowUp"&&!(e.key==="Enter"&&e.target===input.current))return;
     const choices=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("[data-option]"));
     if(!choices.length)return;
     const previous=choices.findIndex(el=>el===e.target);
     e.preventDefault();
     if(e.key==="Enter")choices[0].click();
     else if(e.key==="ArrowUp"&&previous<=0)input.current?.focus();
     else choices[Math.min(choices.length-1,previous+(e.key==="ArrowDown"?1:-1))].focus();
   }}>
   <div className="query-field">
     <Search aria-hidden="true"/>
     <input ref={input} autoComplete="off" aria-label="Поиск по кабинету" placeholder="Имя, контакт или предмет" value={query} onChange={e=>update(e.target.value)}/>
     {query&&<button type="button" className="round" aria-label="Очистить запрос" onClick={()=>{update("");input.current?.focus()}}><X/></button>}
   </div>
   <small role="status">{query.trim() ? "Учеников найдено — "+students.length+" · занятий — "+lessons.length : "Поиск по ученикам и занятиям"}</small>
   {!query.trim()&&<div className="find-shortcuts">{actions.map(([key,label,Icon])=><button type="button" onClick={()=>show(key)} key={key}><Icon/>{label}</button>)}</div>}
   {students.length>0&&<section><h3>Ученики</h3>
    {students.slice(0,5).map(({card,due})=>
     <button type="button" className="find-row" data-option="" key={card.student} onClick={()=>show("card",card.student)}>
      <Avatar name={card.name}/><span><b>{card.name}</b><small>{card.subject}{due>0?" · к оплате "+money(due):""}</small></span><ChevronRight/>
     </button>)}
   </section>}
   {lessons.length>0&&<section><h3>Занятия</h3>
    {lessons.slice(0,6).map(l=>
     <button type="button" className="find-row" data-option="" key={l.id} onClick={()=>show("lesson",l.id)}>
      <CalendarDays/><span><b>{local(l.begins,s.zone).toFormat("d MMMM, HH:mm")} · {l.sname}</b>
      <small>{l.subject} · {lessonFormat(l)}{l.status==="request"?" · заявка":""}</small></span><ChevronRight/>
     </button>)}
   </section>}
   {!students.length&&!lessons.length&&<div className="roster-empty">
    <EmotionCat mood="curious"/><p>Совпадений нет</p>
    <button className="soft" type="button" onClick={()=>{update("");input.current?.focus()}}>Искать заново</button>
   </div>}
   {!query.trim()&&<button type="button" className="text" onClick={()=>go("ledger")}><NotebookPen/>Открыть табель</button>}
   </div>
 </Dialog>
}
