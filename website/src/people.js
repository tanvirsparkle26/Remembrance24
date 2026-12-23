    function Language(){
      return btn(window.R24bn?"English":"বাংলা",()=>window.R24switch(window.R24bn?"en":"bn"),"lang-toggle",{lang:window.R24bn?"en":"bn","aria-label":window.R24bn?"Switch to English":"বাংলায় দেখুন"})
    }
    function Credits(){
      return h("small",{className:"r-credit"},window.R24bn?"নির্মাণে ":"Developed by ",link("https://tanvir-hasan.tanvir-hasan-5133.chatgpt.site/","Tanvir Hasan"),window.R24bn?" ও ":" & ",link("/nazim-uddin","Md. Nazim Uddin"))
    }
    function Profile({person}){
      const b=window.R24bn,t=person==="T",name=t?"Tanvir Hasan":"Md. Nazim Uddin";
      const role=t?(b?"সিএসই স্নাতক ও সফটওয়্যার ডেভেলপার":"CSE graduate and software developer"):(b?"সফটওয়্যার ইঞ্জিনিয়ার":"Software engineer");
      const intro=t?(b?"আমি কম্পিউটার সায়েন্স অ্যান্ড ইঞ্জিনিয়ারিংয়ে স্নাতক। বর্তমানে সফটওয়্যার প্রকল্পের পাশাপাশি এআই বট ও এজেন্ট তৈরি করছি।":"I’m a Computer Science and Engineering graduate. I build software projects, including AI bots and agents."):(b?"আমি একটি প্রতিষ্ঠানে সফটওয়্যার ইঞ্জিনিয়ার হিসেবে কাজ করছি। তানভীর হাসানের সঙ্গে আমি Remembrance24 তৈরি করেছি।":"I work as a software engineer at a company. I developed Remembrance24 with Tanvir Hasan.");
      return div("container page bio",link("/",b?"← হোমে ফিরুন":"← Back to home"),h("article",{className:"panel"},
       div("bio-head",div("initials",t?"TH":"NU"),div("",h("h1",null,name),h("strong",null,role))),
       h("p",null,intro),
       t&&div("bio-tags",... (b?["সফটওয়্যার উন্নয়ন","এআই বট","এআই এজেন্ট"]:["Software development","AI bots","AI agents"]).map(x=>h("span",{key:x},x))),
       h("h2",null,b?"নির্বাচিত প্রকল্প":"Featured project"),
       div("bio-project",h("img",{src:"/mark.svg",width:50,height:52,alt:""}),div("",link("/","Remembrance24 ↗"),h("p",null,b?"দৈনিক দরুদ শরিফ ও জিকির, নামাজের সময়সূচি এবং কমিউনিটির জন্য বাংলা ও ইংরেজিতে ওয়েবসাইট ও অ্যান্ড্রয়েড অ্যাপ।":"A bilingual website and Android app for daily Darood Sharif and Zikr, prayer times and community discussions."))),
       link(t?"/nazim-uddin":"https://tanvir-hasan.tanvir-hasan-5133.chatgpt.site/",(t?"Md. Nazim Uddin":"Tanvir Hasan")+" →")))
    }
    function DeleteHelp({ctx}){
      const bn=window.R24bn;
      return div("container page",div("panel narrow",
        h("h1",null,bn?"Remembrance24 অ্যাকাউন্ট মুছুন":"Delete your Remembrance24 account"),
        h("p",null,bn?"ইমেইল দিয়ে লগইন করুন। সেটিংসে অ্যাকাউন্ট মুছুন বেছে নিয়ে পাসওয়ার্ড দিন এবং স্থায়ীভাবে মোছার বিষয়টি নিশ্চিত করুন।":"Sign in with your email, open Settings, choose Delete account, enter your password and confirm permanent deletion."),
        link(ctx.s.user?"/settings":"/login",ctx.s.user?(bn?"সেটিংস":"Settings"):(bn?"লগইন":"Log in"),"btn"),
        h("p",null,bn?"এতে প্রোফাইল, পোস্ট, মন্তব্য, সদস্যপদ, বার্তা ও ব্যক্তিগত গণনা মুছে যাবে। নিরীক্ষা লগে আপনার আইডি ও সময় থাকতে পারে। অফলাইন গণনা সরাতে ডিভাইসে অ্যাপের ডেটা মুছুন।":"This removes your profile, posts, comments, memberships, messages and personal counts. Audit records can retain your participant ID and timestamps. To remove guest and offline counts, clear site or app data on your device."),
        link("/forgot",bn?"পাসওয়ার্ড পুনরুদ্ধার":"Recover your password")," · ",link("/privacy",bn?"গোপনীয়তা নীতি":"Privacy policy")))
    }
    function rules(user){
      const k="rules-v1:"+user.id;
      if(get(k))return true;
      if(!confirm(window.R24bn?"প্রকাশের আগে সম্মতি দিন। ঘৃণা, হয়রানি, যৌন বা সহিংস বিষয়বস্তু, স্প্যাম ও ব্যক্তিগত তথ্য প্রকাশ নিষিদ্ধ। আপত্তিকর লেখা মুছে ফেলা এবং অ্যাকাউন্ট স্থগিত করা হতে পারে। আপনি কি সম্মত?":"Agree to the community rules before posting. No hate, harassment, violent or sexual material, spam or sharing private information. Moderators can remove content and suspend accounts. Do you agree?"))return false;
      put(k,true);return true;
    }
    function Safety({ctx,entry,comment=false,block}){
      if(entry.author===ctx.s.user?.id)return null;
      const bn=window.R24bn;
      function report(){
        if(!ctx.s.user)return go("/login");
        const reason=prompt(bn?"প্রশাসককে জানান। সমস্যার কারণ লিখুন।":"Report to the moderators. What is wrong with this content?");
        if(!reason?.trim())return;
        ctx.run(async()=>{await request("contact",{body:"Report "+(comment?"comment":"post")+" #"+entry.id+" by "+entry.author+" — "+reason.trim().slice(0,500)+"\n"+entry.body.slice(0,900)});ctx.notify(bn?"অভিযোগ পাঠানো হয়েছে।":"Report sent.")})
      }
      return div("actions wrap",btn(bn?"অভিযোগ":"Report",report,"plain"),btn(bn?"ব্লক করুন":"Block author",()=>{if(confirm(bn?"এই ডিভাইসে এই লেখকের পোস্ট ও মন্তব্য লুকাবেন?":"Hide posts and comments from this author on this device?"))block(entry.author)},"plain"))
    }
