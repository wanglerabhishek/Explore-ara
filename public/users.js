(()=>{
  const $=id=>document.getElementById(id);let page=1,pages=1,query='',request=0;
  let busy=false;
  const labels={user:'User',admin:'Admin',super_admin:'Super Admin'};
  const fmt=new Intl.NumberFormat('en-IN');const dateFmt=new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
  function cell(tr,value,cls){const td=document.createElement('td');td.textContent=value??'—';if(cls)td.className=cls;tr.append(td);}
  function actions(tr,u){
    const td=document.createElement('td');td.className='account-actions';tr.append(td);
    if(u.role==='super_admin'){td.textContent='Protected owner';return;}
    const options=Number(u.blocked)?[['unblock','Unblock']]:[[u.role==='admin'?'demote':'promote',u.role==='admin'?'Remove Admin':'Make Admin'],['block','Block'],['logout','Force logout']];
    for(const [action,label] of options){const b=document.createElement('button');b.type='button';b.textContent=label;b.className=action==='block'?'danger':'secondary';b.addEventListener('click',async()=>{
      if(busy||!confirm(label+' for '+u.name+'?'))return;busy=true;for(const btn of $('rows').querySelectorAll('button'))btn.disabled=true;
      try{const r=await fetch('/api/admin/users/'+encodeURIComponent(u.id)+'/manage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})});const data=await r.json();if(!r.ok)throw Error(data.message||'Account update failed.');$('action-message').textContent=data.message;await load();}
      catch(e){$('action-message').textContent=e.message;}finally{busy=false;for(const btn of $('rows').querySelectorAll('button'))btn.disabled=false;}
    });td.append(b);}
  }
  async function visits(){try{const r=await fetch('/api/site/visits',{cache:'no-store'});if(!r.ok)throw Error();$('visits').textContent=fmt.format((await r.json()).total);}catch{$('visits').textContent='—';}}
  async function load(){const mine=++request;$('status').textContent='Loading accounts…';$('prev').disabled=$('next').disabled=true;try{
    const response=await fetch('/api/admin/users?'+new URLSearchParams({q:query,page:String(page)}),{cache:'no-store'});
    if(mine!==request)return;
    if(response.status===401){location.replace('/login.html?next=%2Fusers.html');return;}
    if(response.status===403){$('rows').replaceChildren();for(const id of ['total','active','admins','users','owners','blocked'])$(id).textContent='—';throw Error('Admin access required.');}
    if(!response.ok)throw Error('Unable to load users.');
    const data=await response.json();if(mine!==request)return;
    page=data.page;pages=data.pages;const owner=data.viewerRole==='super_admin';$('action-heading').hidden=!owner;$('management-role').textContent=owner?'SUPER ADMIN / OWNER CONTROL':'ADMIN / USER MANAGEMENT';for(const id of ['total','active','admins','users','owners','blocked'])$(id).textContent=fmt.format(data.summary[id]);
    const fragment=document.createDocumentFragment();for(const u of data.users){const tr=document.createElement('tr');cell(tr,u.id);cell(tr,u.name);cell(tr,u.email);cell(tr,labels[u.role]||u.role,'role-'+u.role);const d=new Date(u.created_at);cell(tr,Number.isNaN(d.getTime())?'—':dateFmt.format(d));cell(tr,Number(u.active_session)?'Valid session':'No valid session',Number(u.active_session)?'session-valid':'');cell(tr,Number(u.blocked)?'Blocked':'Enabled',Number(u.blocked)?'account-blocked':'');if(owner)actions(tr,u);fragment.append(tr);}
    $('rows').replaceChildren(fragment);$('status').textContent=fmt.format(data.matching)+' matching account(s)';$('page').textContent=`Page ${page} of ${pages}`;$('prev').disabled=page<=1;$('next').disabled=page>=pages;
  }catch(error){if(mine===request){$('rows').replaceChildren();$('status').textContent=error.message;}}}
  $('search-form').addEventListener('submit',e=>{e.preventDefault();query=$('query').value.trim();page=1;load();});$('prev').onclick=()=>{if(page>1){page--;load();}};$('next').onclick=()=>{if(page<pages){page++;load();}};$('refresh').onclick=()=>{load();visits();};load();visits();
})();
