// Bounding-sphere camera fit with a reserved lower region for the narrative.
export function campusFrameDistance(radius:number,verticalFovDeg:number,aspect:number){
 const half=verticalFovDeg*Math.PI/360;
 const usable=Math.min(Math.atan(Math.tan(half)*.70),Math.atan(Math.tan(half)*Math.max(.1,aspect)*.90));
 return Math.max(.1,radius)/Math.sin(Math.max(.01,usable))*1.05;
}
const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*t*(t*(t*6-15)+10);};
export function campusOverviewWeight(progress:number){
 // Brief establishing shot; return to the aircraft during the survey.
 return smooth((progress-.19)/.09)*smooth((.49-progress)/.10);
}
