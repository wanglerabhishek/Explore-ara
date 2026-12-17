const validId=id=>/^\d+$/.test(String(id)) && Number.isSafeInteger(Number(id)) && Number(id)>0;
function clean(body) {
  const {name,description,location,category_id,image_url}=body||{};
  const title=typeof name==='string'?name.trim():'';
  const address=typeof location==='string'?location.trim():'';
  if(!title||title.length>255||!address||address.length>255||!validId(category_id)) return null;
  if(description!=null && (typeof description!=='string'||description.length>20000)) return null;
  let image=null;
  if(image_url) {
    if(typeof image_url!=='string'||image_url.length>2048) return null;
    try{const url=new URL(image_url);if(!['http:','https:'].includes(url.protocol))return null;image=image_url.trim();}catch{return null;}
  }
  return [title,description?.trim()||null,address,Number(category_id),image];
}

module.exports={validId,clean};
