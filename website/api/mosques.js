import {db} from "hatchable";
export const methods=["GET"];
export const access="public";
export default async function(req,res){
 const city=req.query.city;
 if(!["Dhaka","Chattogram"].includes(city))return res.status(400).json({error:"Choose a city."});
 const {rows}=await db.query("SELECT places FROM mosque_cache WHERE city=$1",[city]);
 res.setHeader("Cache-Control","public, max-age=86400");
 return res.json(rows[0]?.places||[]);
}