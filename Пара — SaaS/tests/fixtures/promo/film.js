
const film=document.getElementById('film'),cc=document.getElementById('cc'),errorBox=document.getElementById('error');
const nav=[...document.querySelectorAll('nav button')],cues=[[[0.39,3.43,"До следующего урока\nещё сорок минут."],[3.74,6.45,"Пишет Максим:\n«Можно перенести урок?»"],[6.65,9.81,"А следом — его мама:\n«Что задали на дом?»"],[10.05,12.58,"Мне даже не надо\nлистать переписку."],[12.95,15.08,"Просто открываю «Пару»."]],[[0.28,1.81,"Меня зовут Анна."],[1.99,3.83,"Я преподаю математику."],[4.13,6.36,"На своей странице я указываю,"],[6.38,8.99,"сколько стоит урок\nи когда я свободна."],[9.35,12.35,"По ссылке ученик\nсам выбирает время."],[12.45,15.55,"Заниматься можно онлайн\nили у меня дома."],[15.91,18.65,"Мне остаётся\nподтвердить запись."]],[[0.26,1.85,"Вот моя неделя."],[2.04,4.12,"А вот план на сегодня."],[4.31,7.53,"По понедельникам\nмы занимаемся с Максимом."],[7.66,9.49,"Ставлю сразу три урока."],[9.61,13.66,"Если планы меняются,\nпредлагаю другое время."],[13.92,16.05,"Сейчас мы тестируем бота."],[16.15,18.98,"Он напишет, если появится окно."]],[[0.15,2.77,"Сегодня мы с Максимом\nвместо часа"],[2.79,4.69,"занимались сорок пять минут."],[4.79,7.39,"Я ввожу время,\nи «Пара» сама всё считает."],[7.52,9.38,"Девятьсот рублей."],[9.67,11.67,"Нахожу Максима по имени."],[11.74,13.27,"Вот его карточка."],[13.34,16.38,"Задание увидят\nи Максим, и его мама."],[16.52,18.82,"А мои заметки — только я."]],[[0.28,2.63,"Максим открывает дневник\nна телефоне."],[2.8,4.26,"А вот и задание."],[4.49,7.12,"Тут же он может свериться\nс расписанием"],[7.14,8.92,"и подтвердить урок."],[9.43,11.31,"У его мамы свой кабинет."],[11.4,13.11,"Доступ открываю я."],[13.2,15.62,"Теперь и она видит, что задано."],[15.75,18.9,"А если есть вопрос,\nможет написать мне в чат."]],[[0.35,3.57,"Вечером отмечаю оплату за урок."],[4.17,6.7,"Авансы и долги видны отдельно."],[6.85,9.18,"Отчёт за месяц можно скачать."],[9.62,11.04,"Попробуйте сами."],[11.18,13.91,"Выберите стиль,\nкоторый вам нравится."],[14.23,15.12,"«Пара»."],[15.16,18.64,"Время между уроками теперь ваше."]]];
const track=film.addTextTrack('captions','Русские','ru');
track.mode='hidden';
for (const [k,lines] of cues.entries()) for (const [a,b,text] of lines) track.addCue(new VTTCue(k*19.2+a,k*19.2+b,text));
function reflect() {
 const t=film.currentTime;
 nav.forEach((b,i)=>{
   const a=Number(b.dataset.at),end=i===nav.length-1?115.2:Number(nav[i+1].dataset.at);
   const active=t>=a&&(t<end||i===nav.length-1);
   if(active)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');
   b.style.setProperty('--progress',active?Math.min(100,(t-a)/(end-a)*100)+'%':'0%');
 })
}
function captionState(){cc.setAttribute('aria-pressed',String(track.mode==='showing'))}
cc.addEventListener('click',()=>{track.mode=track.mode==='showing'?'hidden':'showing';captionState()});
film.textTracks.addEventListener('change',captionState);
for(const ev of ['timeupdate','seeked','loadedmetadata','ended'])film.addEventListener(ev,reflect);
film.addEventListener('error',()=>errorBox.hidden=false);
if(film.error)errorBox.hidden=false;
nav.forEach(b=>b.addEventListener('click',()=>{
 film.currentTime=Number(b.dataset.at)+.04;reflect();
 film.play().catch(()=>{if(film.error)errorBox.hidden=false});
 if(matchMedia('(max-width:980px)').matches)film.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
}));
reflect()
