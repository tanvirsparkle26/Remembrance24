const acorn=require('acorn'),walk=require('acorn-walk'),fs=require('fs'),esbuild=require('esbuild')
const read=f=>fs.readFileSync("src/"+f,'utf8');
const dict=Object.fromEntries(read('bn.txt').split('\n').filter(l=>l.includes('|')).map(l=>l.split('|')));
const privacy=[
"অতিথির গণনা ও নামাজের পছন্দ আপনার ডিভাইসে থাকে। পোস্ট, মন্তব্য এবং প্রদর্শিত নাম বা আইডি সবার জন্য উন্মুক্ত। মানচিত্রে OpenStreetMap ব্যবহৃত হয়। শহরের বাইরে মসজিদ খুঁজতে আপনার অনুমতি নিয়ে আনুমানিক অবস্থান OpenStreetMap France-এ পাঠানো হয়। গন্তব্য ও অনুমোদিত অবস্থান দিয়ে Google Maps-এ পথনির্দেশ খোলা হয়। ইমেইল অ্যাকাউন্টে নাম, ইমেইল, সুরক্ষিত পাসওয়ার্ড হ্যাশ, সদস্যপদ, পছন্দ ও পাঠের ইতিহাস সংরক্ষিত হয়। লগইন ধরে রাখতে HTTP-only কুকি ব্যবহৃত হয়। পাঠের সংখ্যা সার্ভারে পাঠানো বা মেয়াদ শেষ না হওয়া পর্যন্ত ডিভাইসে থাকে।",
"সবার তালিকায় সাধারণত অংশগ্রহণকারী আইডি দেখা যায়। চাইলে প্রদর্শিত নাম বেছে নিতে পারেন। পাঠের সংখ্যা ও নিয়মিততা সবার কাছে দৃশ্যমান। সহায়তা ও অপব্যবহার রোধে প্রশাসকেরা অ্যাকাউন্ট, বার্তা ও কার্যকলাপ দেখতে পারেন।",
"অ্যাকাউন্ট মুছলে প্রোফাইল, সদস্যপদ, বার্তা ও ব্যক্তিগত গণনা মুছে যায়। নিরীক্ষা রেকর্ডে আইডি ও সময় থেকে যেতে পারে। পুনরুদ্ধার কোডের একমুখী হ্যাশ রাখা হয়। লগইন, নিবন্ধন ও পাসওয়ার্ড পুনরুদ্ধারের জন্য ইমেইল ব্যবহৃত হয়। যাচাইকরণ কোড পাঠাতে ইমেইল সেবাদাতা আপনার ঠিকানা ব্যবহার করে।"
]
for(const [i,p] of ['Guest counts and prayer','Public lists show','Deleting an account'].entries()){
 let s=read('base.js');const begin=s.indexOf(p);if(begin<0)throw Error(p);dict[s.slice(begin,s.indexOf('"',begin))]=privacy[i]
}
const extra={dashboard:"ড্যাশবোর্ড",settings:"সেটিংস",history:"ইতিহাস",profile:"প্রোফাইল",admin:"প্রশাসন"};
function compile(file,target){
 let s=read(file),changes=[];
 walk.ancestor(acorn.parse(s,{ecmaVersion:"latest"}),{Literal(node,parents){
 let a=node.value;if(typeof a!=="string"||file==="base.js"&&node.start<234900)return;
 const k=a.trim(),p=parents.at(-2);
 if(["en-US","en-GB"].includes(a)){changes.push([node.start,node.end,'(window.R24bn?"bn-BD":'+JSON.stringify(a)+')']);return}
 if(!Object.hasOwn(dict,k))return;
 if(file==="community.js"&&['Dhaka','Chattogram','Fajr','Dhuhr','Asr','Maghrib','Isha','Heart','Ameen','Helpful','Reflection','History','Hadith','Qur’an','Culture','Knowledge'].includes(k))return;
 if(p.type==='Property'&&p.key===node||p.type==='BinaryExpression'&&p.operator!=='+'||p.type==='MemberExpression')return;
 if(p.type==='Property'&&['key','value','name','type','id','className','href'].includes(p.key.name))return;
 changes.push([node.start,node.end,'(window.R24bn?'+JSON.stringify(a.replace(k,dict[k]))+':'+JSON.stringify(a)+')'])
 }});
 console.log(file,changes.length);
 for(const [lo,hi,t] of changes.reverse())s=s.slice(0,lo)+t+s.slice(hi);
 if(file==="community.js"){
 s=s.replace('    function Password',read('people.js')+'    function Password').replace('      Password,','      Language,Credits,Password,').replace('routes: {','routes: {"/delete-account":DeleteHelp,"/tanvir-hasan":()=>h(Profile,{person:"T"}),"/nazim-uddin":()=>h(Profile,{person:"N"}),')
 .replace('"In " + Math.floor(left / 60) + "h " + (left % 60) + "m"', 'window.R24bn ? Math.floor(left/60)+" ঘণ্টা "+left%60+" মিনিট পর" : "In " + Math.floor(left / 60) + "h " + (left % 60) + "m"')
 }else{
 s=s.replace('t.split("/").pop().replaceAll("-"," ")','R24label(t.split("/").pop().replace(/-/g," "))')
 .replace('className:"mobile",href:"/login",children:', 'className:"mobile",href:"/login",children:')
 .replace('t?.user?(0,A.jsx)("a",{className:"mobile"', '!t?.user&&(0,A.jsx)("a",{href:"/register",className:"r-menu-signup",children:R24label("Sign up")}),t?.user?(0,A.jsx)("a",{className:"mobile"')
 }
 fs.writeFileSync('public/'+target,esbuild.transformSync(s,{target:"chrome75",minify:true,legalComments:"eof",charset:"utf8"}).code);
}
compile("base.js","app.js");compile("community.js","community.js");
fs.writeFileSync("public/host.js",read('start.js').replace('__DICTIONARY__',()=>JSON.stringify({...dict,...extra})));
