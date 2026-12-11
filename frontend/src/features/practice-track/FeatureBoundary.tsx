import {useEffect,useState,useSyncExternalStore,type ReactNode} from 'react';
import {NavLink,Navigate,useLocation} from 'react-router';
import {LineIcon,type LineIconName} from './components/LineIcon';
import {hostSession} from './integration/host';
import {api} from './api';
import './styles.css';

type Section='practice'|'track';
/** Each team tab shows only its own pages. `end` keeps the first link from staying active on its subpages */
const MENU:Record<Section,{to:string;label:string;icon:LineIconName;end?:boolean}[]>={
 practice:[{to:'/practice',label:'Start',icon:'mic',end:true},{to:'/practice/history',label:'History',icon:'history'},{to:'/practice/settings',label:'Settings',icon:'settings'}],
 track:[{to:'/track',label:'Applications',icon:'table',end:true},{to:'/track/board',label:'Board',icon:'board'},{to:'/track/calendar',label:'Calendar',icon:'calendar'},{to:'/track/stats',label:'Stats',icon:'chart'}],
};

/** The tab a detail page belongs to when it was opened from a plain link */
const detailHome=(path:string)=>/^\/track\/(?!board$|calendar$|stats$)[^/]+$/.test(path)?'/track':/^\/practice\/sessions\/[^/]+$/.test(path)?'/practice/history':null;

/** Shown only when the practice server can't be reached. Transcription status lives next to the record button instead */
function ServerDown(){
 const [down,setDown]=useState(false);
 useEffect(()=>{let active=true;api.health().catch(()=>{if(active)setDown(true);});return()=>{active=false;};},[]);
 return down?<p className="card err" role="alert">Can't reach the practice server. Keep this page open and try again in a moment.</p>:null;
}
export default function FeatureBoundary({section,children}:{section:Section;children:ReactNode}){
 const session=useSyncExternalStore(hostSession.subscribe,hostSession.getSnapshot);
 const location=useLocation();
 // Real browsers take ~15px for the page scrollbar: reserve it always, so a short page (Board) and a long one (Stats)
 // are the same width as the team's long pages (Home) and switching tabs doesn't nudge the screen sideways
 useEffect(()=>{const root=document.documentElement;const before=root.style.scrollbarGutter;root.style.scrollbarGutter='stable';return()=>{root.style.scrollbarGutter=before;};},[]);
 // A detail page (an application, a session review) keeps the tab it was opened from marked
 const entry=(location.state as {from?:string}|null)?.from??detailHome(location.pathname);
 // During an interview the sub-menu steps aside so the question is the first thing on the page (Apple HIG 점검, ADR 0010)
 const interviewing=/^\/practice\/sessions\/[^/]+\/run$/.test(location.pathname);
 if(!session.ready)return <p role="status">Checking your sign-in…</p>;
 if(!session.userId)return <Navigate to="/login" state={{from:location}} replace/>;
 return <div className="practice-track" lang="en" key={session.revision}>
  {!interviewing&&<nav className="pt-nav" aria-label={section==='practice'?'Practice menu':'Track menu'}>
   {MENU[section].map(item=><NavLink key={item.to} to={item.to} end={item.end} className={({isActive})=>isActive||entry===item.to?'active':''}><LineIcon name={item.icon} size={16}/>{item.label}</NavLink>)}
  </nav>}
  <ServerDown/><div className="pt-content">{children}</div>
 </div>;
}
