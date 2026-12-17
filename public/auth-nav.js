(()=>{
 const nav=document.querySelector('.nav-actions');if(!nav)return;
 const find=x=>nav.querySelector('[data-'+x+']');
 const login=find('login'),signup=find('signup'),name=find('user'),logout=find('logout');
 if(!login||!signup||!name||!logout)return;
 const my=find('my-places'),admin=find('admin'),approvals=find('approvals'),users=find('manage-users');
 const profile=document.createElement('details');profile.className='profile-dropdown';profile.hidden=true;
 const trigger=document.createElement('summary');trigger.className='profile-trigger';
 const icon=document.createElement('span');icon.className='profile-icon';icon.setAttribute('aria-hidden','true');icon.textContent='●';
 const label=document.createElement('span');label.className='profile-label';
 const role=document.createElement('small');role.className='profile-role';
 label.append(name,role);const arrow=document.createElement('span');arrow.className='profile-arrow';arrow.textContent='▾';arrow.setAttribute('aria-hidden','true');
 trigger.append(icon,label,arrow);
 const menu=document.createElement('div');menu.className='profile-menu';
 for(const item of [my,admin,approvals,users,logout])if(item)menu.append(item);
 profile.append(trigger,menu);nav.append(profile);
 const next=location.pathname+location.search+location.hash;
 login.href='/login.html?next='+encodeURIComponent(next);signup.href='/login.html?mode=signup&next='+encodeURIComponent(next);
 const names={user:'User',admin:'Admin',super_admin:'Super Admin'};
 let seq=0;
 async function refresh(){const mine=++seq;try{
  const response=await fetch('/api/auth/me',{cache:'no-store'});if(!response.ok)throw Error('Session unavailable');
  const {user}=await response.json();if(mine!==seq)return;
  const r=user?.role;const privileged=['admin','super_admin'].includes(r);
  document.documentElement.dataset.accountRole=names[r]?r:'guest';
  login.hidden=signup.hidden=!!user;profile.hidden=!user;name.hidden=logout.hidden=!user;
  if(my)my.hidden=!user;for(const item of [admin,approvals,users])if(item)item.hidden=!privileged;
  name.textContent=user?'Hi, '+user.name:'';name.title=name.textContent;role.textContent=names[r]||'';
  icon.textContent=r==='super_admin'?'◆':r==='admin'?'A':'U';
  if(!user){profile.open=false;if(['/admin.html','/approvals.html','/users.html','/my-places.html'].includes(location.pathname))location.replace('/login.html?next='+encodeURIComponent(next));}
 }catch(e){console.error(e);}}
 document.addEventListener('click',e=>{if(!profile.contains(e.target))profile.open=false;});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&profile.open){profile.open=false;trigger.focus();}});
 logout.addEventListener('click',async()=>{logout.disabled=true;try{
  const r=await fetch('/api/auth/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!r.ok)throw Error('Logout failed.');location.replace('/index.html');
 }catch(e){alert(e.message);}finally{logout.disabled=false;}});
 window.addEventListener('pageshow',refresh);refresh();
})();
