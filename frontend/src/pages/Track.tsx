import {lazy,Suspense} from 'react';
const TrackFeature=lazy(()=>import('../features/practice-track/routes').then(module=>({default:module.TrackFeature})));
export default function Track(){return <Suspense fallback={<p role="status">Loading…</p>}><TrackFeature/></Suspense>;}
