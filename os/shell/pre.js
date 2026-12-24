const $=(s,r=document)=>r.querySelector(s), esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const KEY='updraft.v1', root=document.documentElement, themed=()=>root.dataset.theme||'';let host=themed(),mine=false;
