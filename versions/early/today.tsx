function LessonBoard({pending,next}:{pending:Lesson[];next?:Lesson}) {
  const {s,show,go}=useApp()
  const [selected,select]=useState('')
  const index=Math.max(0,pending.findIndex(l=>l.id===selected))
  const lesson=pending[index]||next
  const awaiting=pending.length>0
  const now=local(s.now,s.zone)
  const start=lesson&&local(lesson.begins,s.zone)
  const first=lesson?.sname.trim().split(/\s+/)[0]||''
  // Use a neutral question for names without an unambiguous ending.
  const instrumental=/ия$/i.test(first)?first.slice(0,-1)+'ей':/ина$|ана$|ена$|она$/i.test(first)?first.slice(0,-1)+'ой':''
  const question=instrumental?'Как прошёл урок с '+instrumental+'?':'Как прошёл урок?'
  return <section className="chalk" aria-label={awaiting?'Отметить прошедший урок':'План занятий'}>
    <div className="chalk-info" aria-live="polite">
      <div className="chalk-title">
        <b className="inline"><Clock3/>
          {awaiting?'Без отметки':lesson?(lesson.begins<=s.now?'Идёт урок':'Ближайший урок'):'Расписание'}
          {lesson&&start&&' · '+(start.hasSame(now,'day')?'':start.toFormat('dd.MM')+', ')+start.toFormat('HH:mm')+'–'+local(lesson.ends,s.zone).toFormat('HH:mm')}
        </b>
        {pending.length>1&&<div className="marker-switch">
          <button aria-label="Предыдущий урок без отметки" onClick={()=>select(pending[(index+pending.length-1)%pending.length].id)}><ChevronLeft/></button>
          <span>{index+1} из {pending.length}</span>
          <button aria-label="Следующий урок без отметки" onClick={()=>select(pending[(index+1)%pending.length].id)}><ChevronRight/></button>
        </div>}
      </div>
      <h2>{awaiting?question:lesson?lesson.sname:'Все уроки отмечены'}</h2>
      <p>{lesson?<>{awaiting?lesson.sname+' · ':''}{lesson.subject} · По плану {duration(lesson.minutes)}</>:'Впереди пока нет занятий. Выберите время для следующего урока.'}</p>
    </div>
    {awaiting?<Commands key={lesson.id} l={lesson} quick/>:<div className="actions">
     {lesson?<button className="primary" onClick={()=>show('lesson',lesson.id)}>Открыть урок <ArrowRight/></button>:<button className="primary" onClick={()=>show('create')}><Plus/>Назначить урок</button>}
     <button onClick={()=>go('week')}>Открыть расписание</button>
    </div>}
  </section>
}

function NextClass({lesson}:{lesson:Lesson}) {
  const {s,show}=useApp()
  const now=local(s.now,s.zone), start=local(lesson.begins,s.zone)
  const delta=Math.ceil(start.diff(now,'minutes').minutes)
  const same=start.hasSame(now,'day')
  return <div className="next-class">
    <div className="row">
      <Avatar name={lesson.sname}/>
      <div className="grow"><h3>{lesson.sname}</h3><small>{lesson.subject} · {s.me.info.format}</small></div>
      <b>{delta<=0?'Идёт урок':same?'Через '+duration(delta):start.toFormat('d MMMM')}</b>
    </div>
    <div className="spread">
     <b className="inline"><Clock3/>{start.toFormat('HH:mm')}–{local(lesson.ends,s.zone).toFormat('HH:mm')}</b>
     <button className="primary" onClick={()=>show('lesson',lesson.id)}>Открыть урок <ArrowRight/></button>
    </div>
  </div>
}

export function Today() {
  const {s,go,show}=useApp()
  const now=local(s.now,s.zone)
  const today=s.lessons.filter(l=>active(l)&&local(l.begins,s.zone).hasSame(now,'day'))
  const pending=s.lessons.filter(l=>expired(l,s)).reverse()
  const next=upcoming(s)
  const later=today.filter(l=>l.status==='planned'&&l.ends>s.now&&l.id!==next?.id)
  const complete=today.filter(l=>l.status!=='planned')
  const requests=s.lessons.filter(l=>l.status==='request')
  const week=s.lessons.filter(l=>active(l)&&local(l.begins,s.zone).hasSame(now,'week'))
  const fact=sum(week,'fact'),plan=sum(week,'minutes')
  const debt=ledger(s.lessons,s.payments).reduce((a,r)=>a+Math.max(0,r.balance),0)
  return <div className="teacher-day">
    <LessonBoard pending={pending} next={next}/>
    <div className="day-columns">
      <section className="panel agenda">
        <div className="spread"><h2>Дальше по расписанию</h2><button className="text" onClick={()=>go('week')}>Все уроки <ChevronRight/></button></div>
        {next&&pending.length>0&&<NextClass lesson={next}/>}
        {later.map(l=><LessonRow l={l} key={l.id}/>)}
        {!later.length&&!(pending.length&&next)&&<Empty>{next&&local(next.begins,s.zone).hasSame(now,'day')?'После этого урока день свободен.':'На сегодня больше нет занятий.'} <button className="text" onClick={()=>show('create')}>Назначить урок</button></Empty>}
        {complete.length>0&&<div className="day-history"><h3>Завершённые сегодня</h3>{complete.map(l=><LessonRow key={l.id} l={l}/>)}</div>}
      </section>
      <div className="stack day-side">
        <section className="panel day-requests">
          <div className="spread"><h2>Новые заявки <em>{requests.length}</em></h2><button aria-label="Все заявки" className="text" onClick={()=>go('requests')}>Все <ChevronRight/></button></div>
          {requests.slice(0,3).map(l=><button className="requestrow" key={l.id} onClick={()=>show('lesson',l.id)}>
            <Avatar name={l.sname}/>
            <div className="grow"><b>{l.sname}</b><small>{local(l.begins,s.zone).toFormat('d MMMM, HH:mm')}</small>
            {l.source?.goal&&<small className="goal">{l.source.goal}</small>}</div><ChevronRight/>
          </button>)}
          {!requests.length&&<Empty>Новых заявок нет. <a className="link" href={'/t/'+s.me.slug}>Открыть страницу записи</a></Empty>}
        </section>
        <section className="panel week-stats">
          <div className="spread"><h2>Эта неделя</h2><button className="text" onClick={()=>go('ledger')}>Табель <ChevronRight/></button></div>
          <div className="spread"><span>Проведено</span><b>{duration(fact)} из {duration(plan)}</b></div>
          <div className="week-meter" aria-hidden="true"><div style={{width:Math.min(100,100*fact/Math.max(1,plan))+'%'}}/></div>
          <div className="two"><div><small>Начислено</small><b>{money(sum(week,'cost'))}</b></div><div><small>Общий долг</small><b>{money(debt)}</b></div></div>
        </section>
      </div>
    </div>
  </div>
}
