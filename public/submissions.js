(()=>{
  const $=id=>document.getElementById(id);
  const admin=document.body.dataset.review==='true';
  const base='/api/submissions';
  const fields=['name','description','location','category_id','image_url'];
  let rows=[],editing=null,busy=false,ready=false;
  if(admin)$('filter').value='pending';
  function message(text,error=false){$('message').textContent=text;$('message').className='message'+(error?' error':'');}
  async function api(url,method='GET',data){
    const response=await fetch(url,{method,cache:'no-store',...(data?{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
    const result=await response.json().catch(()=>({}));
    if(response.status===401){location.replace('/login.html?next='+encodeURIComponent(location.pathname));throw new Error('Please login again.');}
    if(!response.ok)throw new Error(result.message||'Request failed.');return result;
  }
  function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
  function button(text,fn,cls){const b=node('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;}
  function reset(){editing=null;$('submissionForm').reset();$('editor').hidden=admin;$('cancel').hidden=true;$('formTitle').textContent=admin?'Review and edit submission':'Submit a new place';$('save').textContent=admin?'Approve & publish':'Submit for approval';}
  function edit(row){if(busy||!ready)return;editing=row;for(const f of fields)$(f).value=row[f]??'';$('editor').hidden=false;$('cancel').hidden=false;$('formTitle').textContent=admin?'Review: '+row.name:'Edit: '+row.name;$('save').textContent=admin?'Approve & publish':'Resubmit for approval';$('editor').scrollIntoView({behavior:'smooth',block:'start'});}
  function render(){const list=$('list');list.replaceChildren();const filter=$('filter').value;const filtered=rows.filter(r=>filter==='all'||r.status===filter);if(!filtered.length){list.append(node('p','No '+(filter==='all'?'':filter+' ')+'submissions.','muted'));return;}
    for(const r of filtered){const card=node('article',undefined,'listing');card.append(node('h3',r.name),node('span',r.status.toUpperCase(),'status '+r.status));
      if(admin)card.append(node('p','Submitted by: '+r.owner_name+' ('+r.owner_email+')','muted'));
      card.append(node('p',r.category_name+' • '+r.location),node('p',r.description||'No description','muted'));
      if(r.image_url){const link=node('a','View submitted image');try{const url=new URL(r.image_url);if(['http:','https:'].includes(url.protocol)){link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';card.append(link);}}catch{}}
      if(r.review_note)card.append(node('p','Admin feedback: '+r.review_note,'muted'));
      if(r.published_place_id){const a=node('a',r.status==='approved'?'View published place':'View last approved version');a.href='/place-details.html?id='+encodeURIComponent(r.published_place_id);const line=node('p');line.append(a);card.append(line);}
      else card.append(node('p','Not published yet.','muted'));
      const actions=node('div',undefined,'actions');
      if(!admin)actions.append(button('Edit / resubmit',()=>edit(r)));
      else {if(r.status==='pending'){actions.append(button('Review / approve',()=>edit(r)),button('Reject',()=>{const note=prompt('Reason for rejection (optional):','');if(note!==null)perform(()=>api(base+'/review/'+r.id+'/reject','POST',{revision:r.revision,note}));},'secondary'));}actions.append(button('Delete listing',()=>{if(confirm('Permanently delete this submission and any published version?'))perform(()=>api(base+'/review/'+r.id,'DELETE',{revision:r.revision}));},'danger'));}
      card.append(actions);list.append(card);
    }
  }
  async function load(){rows=await api(base+(admin?'/review':'/mine'));render();}
  async function perform(action){if(busy)return;busy=true;$('save').disabled=true;message('');try{const result=await action();reset();message(result.message);try{await load();}catch(error){message(result.message+' List refresh failed: '+error.message,true);}}catch(error){message(error.message,true);}finally{busy=false;$('save').disabled=!ready;}}
  $('submissionForm').addEventListener('submit',event=>{event.preventDefault();if(!ready)return;const data=Object.fromEntries(fields.map(f=>[f,$(f).value]));if(editing)data.revision=editing.revision;if(admin){if(editing)perform(()=>api(base+'/review/'+editing.id+'/approve','POST',data));}else perform(()=>api(base+'/mine'+(editing?'/'+editing.id:''),editing?'PUT':'POST',data));});
  $('cancel').addEventListener('click',reset);$('filter').addEventListener('change',render);$('refresh').addEventListener('click',()=>{if(!busy)load().catch(e=>message(e.message,true));});
  $('save').disabled=true;(async()=>{try{const categories=await api('/api/categories');for(const c of categories){const option=node('option',c.name);option.value=c.id;$('category_id').append(option);}ready=true;$('save').disabled=false;await load();}catch(error){message(error.message,true);$('list').textContent='Unable to load submissions.';}})();
})();
