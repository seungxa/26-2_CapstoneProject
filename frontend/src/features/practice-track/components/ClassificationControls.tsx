import { useEffect, useId, type KeyboardEvent } from 'react';
import { usePopover } from './usePopover';
import { label as nameOf } from '../labels';
import type { ClassificationInput, PracticeTaxonomy, QuestionClassification } from '../types';
export function ClassificationControls({taxonomy,value,onChange,label='Tags'}:{taxonomy:PracticeTaxonomy|null;value:ClassificationInput;onChange:(v:ClassificationInput)=>void;label?:string}) {
 const hint=useId();
 if(!taxonomy?.enabled) return null;
 const keys=value.competency_keys??[];
 return <fieldset className="tag-fields"><legend>{label}</legend><label>Question type<select value={value.question_type??''} onChange={e=>onChange({...value,question_type:e.target.value||null})}><option value="">None</option>{taxonomy.question_types.map(t=><option value={t.key} key={t.key}>{nameOf('questionType',t.key)}</option>)}</select></label>
 <p className="small muted" id={hint}>Competencies this question covers (up to {taxonomy.max_competencies})</p><div className="row small" role="group" aria-labelledby={hint}>{taxonomy.competencies.map(c=><label key={c.key} className="check-label"><input type="checkbox" checked={keys.includes(c.key)} disabled={!keys.includes(c.key)&&keys.length>=taxonomy.max_competencies} onChange={()=>onChange({...value,competency_keys:keys.includes(c.key)?keys.filter(k=>k!==c.key):[...keys,c.key]})}/>{nameOf('competency',c.key)}</label>)}</div></fieldset>;
}
/** Tags saved when the practice started, as chips that sit in the same row as the category chip (no label of their own).
 *  Nothing shows for answers saved before tags existed. */
export function FrozenClassification({snapshot}:{snapshot:QuestionClassification|null|undefined}) {
 if(!snapshot) return null;
 const followup=snapshot.question_role==='followup';
 if(!snapshot.question_type&&!snapshot.competencies.length&&!followup) return null;
 return <>{snapshot.question_type&&<span className="chip">{nameOf('questionType',snapshot.question_type)}</span>}{snapshot.competencies.map(c=><span className="chip" key={c.key}>{nameOf('competency',c.key)}</span>)}{followup&&<span className="chip">Follow-up</span>}</>;
}

/** Tags edited like a Notion multi-select cell: a list just under the tag button. Type is one choice (pick again to
 *  clear), competencies up to the limit; each click saves at once. Esc or a click away closes */
export function TagPicker({taxonomy,value,onChange,anchor,onClose}:{taxonomy:PracticeTaxonomy;value:ClassificationInput;onChange:(v:ClassificationInput)=>void;anchor:HTMLElement|null;onClose:()=>void}) {
 const {ref,style,placed,back}=usePopover(anchor,onClose,260,300);
 useEffect(()=>{ if(placed) ref.current?.querySelector<HTMLElement>('[role="menuitemcheckbox"]')?.focus(); },[placed,ref]);
 const keys=value.competency_keys??[];
 const onKey=(e:KeyboardEvent)=>{
  e.stopPropagation();
  const items=[...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]:not([aria-disabled="true"])')??[])];
  const at=items.indexOf(document.activeElement as HTMLElement);
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){ e.preventDefault(); items[(at+(e.key==='ArrowDown'?1:items.length-1))%items.length]?.focus(); }
  else if(e.key==='Escape'||e.key==='Tab'){ e.preventDefault(); onClose(); back(); }
 };
 const item=(key:string,text:string,on:boolean,disabled:boolean,toggle:()=>void)=>(
  <button key={key} type="button" role="menuitemcheckbox" aria-checked={on} aria-disabled={disabled||undefined} tabIndex={-1}
   className="opt-item" onClick={()=>{ if(!disabled) toggle(); }}><span className="chip">{text}</span>{on&&<span className="ctx-check" aria-hidden="true">✓</span>}</button>);
 return <div ref={ref} className="opt-picker tag-picker" role="menu" aria-label="Tags" style={style} onKeyDown={onKey} onClick={e=>e.stopPropagation()}>
  <div className="ctx-group">Type</div>
  {taxonomy.question_types.map(t=>item(t.key,nameOf('questionType',t.key),value.question_type===t.key,false,()=>onChange({...value,question_type:value.question_type===t.key?null:t.key})))}
  <div className="ctx-group">Competencies · up to {taxonomy.max_competencies}</div>
  {taxonomy.competencies.map(c=>item(c.key,nameOf('competency',c.key),keys.includes(c.key),!keys.includes(c.key)&&keys.length>=taxonomy.max_competencies,
   ()=>onChange({...value,competency_keys:keys.includes(c.key)?keys.filter(k=>k!==c.key):[...keys,c.key]})))}
 </div>;
}
