window.R24_HOSTED=true;
(function(){
 if(location.pathname==="/mobile")history.replaceState(null,"","/login");
 const url=new URL(location.href);
 let lang=url.searchParams.get("lang");
 if(lang==="bn"||lang==="en"){url.searchParams.delete("lang");history.replaceState(null,"",url.href)}
 else {try{lang=localStorage.getItem('r24-lang')}catch{}}
 function remember(l){
  try{localStorage.setItem("r24-lang",l)}catch{}
  document.cookie="r24_lang="+l+"; Max-Age=31536000; Path=/; SameSite=Strict; Secure";
 }
 window.R24bn=lang==="bn";
 document.documentElement.lang=window.R24bn?"bn":"en";
 remember(document.documentElement.lang);
 window.R24switch=l=>{remember(l);let next=new URL(location.href);next.searchParams.set("lang",l);location.replace(next.href)};
 window.R24label=s=>window.R24bn&&Object.prototype.hasOwnProperty.call(dictionary,s)?dictionary[s]:s;
 const dictionary=__DICTIONARY__;
 if(!Array.prototype.at)Object.defineProperty(Array.prototype,"at",{value:function(i){return this[i<0?this.length+i:i]}});
 if(!Object.hasOwn)Object.hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 if(!crypto.randomUUID)crypto.randomUUID=()=>{const b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;return Array.from(b,(x,i)=>([4,6,8,10].includes(i)?"-":"")+x.toString(16).padStart(2,"0")).join("")};
})();
