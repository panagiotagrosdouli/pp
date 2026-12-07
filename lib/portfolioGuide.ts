// Deterministic local retrieval; no remote language model or personal data transfer.
export const topics=[
 {title:"Education",terms:["education","degree","university","duth","studies","σπουδ","πανεπιστ","πτυχ"],body:"Panagiota completed a five-year Integrated MEng in Electrical and Computer Engineering at Democritus University of Thrace in 2026.",href:"/about"},
 {title:"Diploma thesis",terms:["thesis","forecast","prediction","pedestrian","διπλωματ","προβλεψ"],body:"The diploma thesis is titled Trajectory Prediction of Vulnerable Road Users at Smart Intersections for Road Safety and Autonomous Driving Applications. The research page describes the compared models, evaluation metrics and limitations.",href:"/projects/diploma-thesis"},
 {title:"DynNav",terms:["dynnav","recoverability","return","risk","επιστροφ","κινδυν"],body:"DynNav investigates navigation that preserves return options under history-dependent hazards. Its documented evidence is controlled software simulation, not physical robot validation.",href:"/projects/dynnav"},
 {title:"SLAM simulator",terms:["slam","lidar","mapping","map","turtlebot","χαρτ","ρομποτ"],body:"The interactive browser simulation estimates pose from noisy odometry and range measurements and builds an occupancy grid. Engineering details expose diagnostic comparisons. It is not a physical robot experiment.",href:"/#robotics-lab"},
 {title:"Industry experience",terms:["intern","ozzie","experience","industry","yolo","segmentation","πρακτικ","εργασ"],body:"In July–August 2025, Panagiota interned at OZZIE Robotics, working on dataset preparation, annotation and evaluation of a YOLO-based semantic segmentation model.",href:"/about"},
 {title:"Contact",terms:["contact","email","hire","collaborat","επικοινων"],body:"The contact page contains the available professional contact options.",href:"/contact"}
] as const;
export function retrievePortfolioTopic(query:string){
 const normalized=query.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu,"");
 const ranked=topics.map(topic=>({topic,score:topic.terms.reduce((sum,term)=>sum+(normalized.includes(term)?1:0),0)})).sort((a,b)=>b.score-a.score);
 return ranked[0]?.score?ranked[0].topic:null;
}
