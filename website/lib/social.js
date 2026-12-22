import { db } from 'hatchable';
const rows=async(sql,args=[])=>(await db.query(sql,args)).rows;
export async function limit(key,seconds,max) {
 const result=await rows(`INSERT INTO mobile_limit(key,until_at,hits) VALUES($1,now()+ $2 * interval '1 second',1)
 ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN mobile_limit.until_at<=now() THEN 1 ELSE mobile_limit.hits+1 END,
 until_at=CASE WHEN mobile_limit.until_at<=now() THEN excluded.until_at ELSE mobile_limit.until_at END RETURNING hits`,[key,seconds]);
 return result[0].hits<=max;
}
export async function social(res,user,p){
 const me=user?.id||'', admin=!!user?.admin, op=p.op, id=Number(p.id)||0;
 const fail=(message,status=400)=>res.status(status).json({error:message});
 const body=typeof p.text==="string"?p.text.trim():"";
 if(!Number.isSafeInteger(id)||id<0||id>2147483647)return fail("Invalid reference.");
 if(!['read','thread'].includes(op)){
  if(!me)return fail("Please sign in to participate.",401);
  if(!await limit('feed:'+me,60,35))return fail("Please wait a minute before posting again.",429);
  const label=user.anon ? me:String(user.display||me).trim().slice(0,60);
  await rows("INSERT INTO authors VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET label=excluded.label",[me,label]);
  if(op==="post"){
   if(!["Reflection","Qur’an","Hadith","History","Culture","Knowledge"].includes(p.topic)||!body||body.length>3000)return fail("Choose a topic and write up to 3,000 characters.");
   if(!await limit("post:"+me,3600,12))return fail("You can publish 12 posts an hour.",429);
   await rows("INSERT INTO posts(author,topic,body) VALUES($1,$2,$3)",[me,p.topic,body]);
  }else if(op==="comment"){
   if(!body||body.length>1000)return fail("Write a comment up to 1,000 characters.");
   await rows("INSERT INTO comments(post,author,body) SELECT id,$2,$3 FROM posts WHERE id=$1",[id,me,body]);
  }else if(op==="react"){
   if(!p.kind)await rows("DELETE FROM reactions WHERE post=$1 AND author=$2",[id,me]);
   else if(["Heart","Ameen","Helpful"].includes(p.kind))await rows("INSERT INTO reactions(post,author,kind) SELECT id,$2,$3 FROM posts WHERE id=$1 ON CONFLICT(post,author) DO UPDATE SET kind=excluded.kind",[id,me,p.kind]);
   else return fail("Unknown reaction.");
  }else if(op==="follow"&&typeof p.target==="string"&&p.target!==me){
   if(p.on)await rows("INSERT INTO follows SELECT $1,id FROM authors WHERE id=$2 ON CONFLICT DO NOTHING",[me,p.target]);
   else await rows("DELETE FROM follows WHERE author=$1 AND target=$2",[me,p.target]);
  }else if(op==="remove"||op==="remove-comment"){
   const removed=await rows("DELETE FROM "+(op==="remove"?"posts":"comments")+" WHERE id=$1 AND (author=$2 OR $3) RETURNING id",[id,me,admin]);
   if(!removed.length)return fail("You can't remove this item.",403);
  }else return fail("Unknown action.");
  return res.json({ok:true});
 }
 if(op==="thread"){
  const offset=Math.min(100000,Math.max(0,parseInt(p.offset)||0));
  return res.json({comments:await rows("SELECT c.*,a.label FROM comments c JOIN authors a ON a.id=c.author WHERE c.post=$1 ORDER BY c.id LIMIT 51 OFFSET $2",[id,offset])});
 }
 const top=await rows(`WITH days AS (SELECT author,(created AT TIME ZONE 'Asia/Dhaka')::date AS day,count(*) AS n FROM posts WHERE created>=now()-interval '30 days' GROUP BY 1,2)
 SELECT author,label,count(*)::int AS days,sum(n)::int AS total FROM days JOIN authors ON authors.id=author GROUP BY author,label
 ORDER BY count(*)*3+sum(least(n,3)) DESC,count(*) DESC,sum(n) DESC,author LIMIT 3`);
 const posts=await rows(`SELECT p.*,a.label, f.target IS NOT NULL AS following,
 (SELECT count(*)::int FROM comments WHERE post=p.id) AS replies,
 (SELECT kind FROM reactions WHERE post=p.id AND author=$1) AS mine,
 (SELECT json_object_agg(r.kind,r.n) FROM (SELECT kind,count(*)::int AS n FROM reactions WHERE post=p.id GROUP BY kind) r) AS reactions
 FROM posts p JOIN authors a ON a.id=p.author LEFT JOIN follows f ON f.target=p.author AND f.author=$1
 WHERE (NOT $2 OR f.target IS NOT NULL) AND ($3=0 OR p.id<$3) AND ($4='' OR p.author=$4)
 ORDER BY p.id DESC LIMIT 11`,[me,!!p.following,id,String(p.author||"").slice(0,100)]);
 return res.json({posts,top});
}