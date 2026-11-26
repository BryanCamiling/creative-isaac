(function(){
  var root=document.documentElement, header=document.querySelector('.site-header');
  // menu
  var btn=document.querySelector('.menu-btn');
  if(btn){btn.addEventListener('click',function(){
    var open=root.classList.toggle('menu-open');btn.setAttribute('aria-expanded',open);
  });
  document.querySelectorAll('.nav a').forEach(function(a){a.addEventListener('click',function(){root.classList.remove('menu-open');btn.setAttribute('aria-expanded','false')})});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){root.classList.remove('menu-open');btn.setAttribute('aria-expanded','false')}});}
  // header border
  var onScroll=function(){header&&header.classList.toggle('scrolled',window.scrollY>8)};
  window.addEventListener('scroll',onScroll,{passive:true});onScroll();
  // reveal
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var els=document.querySelectorAll('.reveal');
  if(reduce||!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('in')})}
  else{var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target)}})},{rootMargin:'0px 0px -8% 0px'});els.forEach(function(e){io.observe(e)})}
  // workflow demo
  var flow=document.querySelector('[data-flow]');
  if(flow){
    var steps=[].slice.call(flow.querySelectorAll('.step')),i=-1,timer=null,total=flow.querySelector('[data-total]');
    var ms=[0,410,180,95,620,140];
    function tick(){
      i++; if(i>=steps.length+2){steps.forEach(function(s){s.classList.remove('on','done')});i=0}
      steps.forEach(function(s,k){s.classList.toggle('done',k<i);s.classList.toggle('on',k===i)});
      if(total){var t=0;for(var k=0;k<=Math.min(i,steps.length-1);k++)t+=ms[k]||0;total.textContent=(t/1000).toFixed(2)+'s';}
    }
    if(reduce){steps.forEach(function(s){s.classList.add('done')})}
    else{
      var vis=new IntersectionObserver(function(en){en.forEach(function(x){
        if(x.isIntersecting&&!timer){timer=setInterval(tick,1100);tick()}
        else if(!x.isIntersecting&&timer){clearInterval(timer);timer=null}
      })});vis.observe(flow);
    }
  }
  // contact form
  var form=document.querySelector('[data-contact]');
  if(form){
    form.addEventListener('submit',function(e){
      e.preventDefault();
      if(!form.reportValidity())return;
      var d=new FormData(form),cfg=window.CI_FORM||{};
      var running=d.getAll('running').join(', ')+(d.get('running_other')?(' / '+d.get('running_other')):'');
      var fields={firstname:d.get('name'),company:d.get('company'),email:d.get('email'),
        message:'Running: '+running+'\nEngagement in mind: '+d.get('engagement')+'\n\nWhat keeps breaking:\n'+d.get('breaking')};
      var ok=form.parentNode.querySelector('.form-ok');
      function done(){form.style.display='none';ok.style.display='block';ok.focus()}
      // 1) the site's own /api/lead function (HubSpot + n8n server side), 2) HubSpot from the browser, 3) email
      fetch('/api/lead',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({fields:fields,website:d.get('website')||'',page:location.href,title:document.title})})
        .then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){done();if(j&&j.next)location.href=j.next})
        .catch(direct);
      function direct(){
      if(cfg.portalId&&cfg.formId){
        fetch('https://api.hsforms.com/submissions/v3/integration/submit/'+cfg.portalId+'/'+cfg.formId,{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({fields:Object.keys(fields).map(function(k){return{name:k,value:fields[k]||''}}),
            context:{pageUri:location.href,pageName:document.title}})
        }).then(function(r){if(!r.ok)throw 0;done();if(cfg.meetingsUrl)location.href=cfg.meetingsUrl}).catch(mail);
      } else mail();
      }
      function mail(){
        var body='Name: '+fields.firstname+'\nCompany: '+(fields.company||'-')+'\nEmail: '+fields.email+'\n\n'+fields.message;
        location.href='mailto:'+(cfg.email||'')+'?subject='+encodeURIComponent('Matching call request: '+(fields.company||fields.firstname))+'&body='+encodeURIComponent(body);
        done();
      }
    });
  }
})();
/* sticky phone CTA: shows after the hero, hides near the footer and on the contact page */
(function () {
  var b = document.querySelector('[data-mcta]'); if (!b || /\/contact\//.test(location.pathname)) return;
  var foot = document.querySelector('.site-footer');
  function upd() { var past = scrollY > innerHeight * 0.7, end = foot && foot.getBoundingClientRect().top < innerHeight; b.classList.toggle('show', past && !end); }
  addEventListener('scroll', upd, { passive: true }); upd();
})();
