package site.hatchable.remembrance24;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.net.http.SslError;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;

public final class MainActivity extends Activity {
    private static final String HOST="remembrance24.hatchable.site", ORIGIN="https://"+HOST;
    private static final int GREEN=0xff087a4b, INK=0xff064e3b, WHITE=0xffffffff;
    private WebView web;
    private View offline;
    private TextView count, state;
    private Button home, tasbih;
    private ProgressBar loader;
    private SharedPreferences pref;
    private GeolocationPermissions.Callback pending;
    private String locationOrigin;
    private boolean failed,bn;
    private Button lang;
    private FrameLayout frame;
    private String tr(String en,String bangla){return bn?bangla:en;}
    private void language(boolean value){
        bn=value;
        pref.edit().putBoolean("bn",bn).apply();
        frame.removeView(offline);
        offline=counter();
        if(failed)state.setText(tr("Site unavailable · Tap Remembrance24 to retry","সাইট খোলা যায়নি · আবার চেষ্টা করতে Remembrance24 চাপুন"));
        frame.addView(offline,-1,-1);
        lang.setText(bn?"English":"বাংলা");
        tasbih.setText(tr("Offline tasbih","অফলাইন তাসবিহ"));
        show(web==null||web.getVisibility()!=View.VISIBLE);
    }
    private void syncLanguage(){
        String cookies=CookieManager.getInstance().getCookie(ORIGIN+"/");
        if(cookies==null)return;
        for(String c:cookies.split(";")){
            String v=c.trim();
            if(v.equals("r24_lang=bn")||v.equals("r24_lang=en")){
                if(bn!=v.endsWith("bn"))language(v.endsWith("bn"));
                break;
            }
        }
    }
    private String number(long n){return String.format(bn?new java.util.Locale("bn","BD"):java.util.Locale.ENGLISH,"%d",n);}
    private void back(){
        if(web!=null&&offline.getVisibility()==View.VISIBLE&&!failed)show(false);
        else if(web!=null&&web.getVisibility()==View.VISIBLE&&web.canGoBack())web.goBack();
        else moveTaskToBack(true);
    }

    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private LinearLayout col(){
        LinearLayout v=new LinearLayout(this);
        v.setOrientation(LinearLayout.VERTICAL);
        v.setGravity(Gravity.CENTER);
        return v;
    }
    private TextView label(String s,int size){
        TextView t=new TextView(this);
        t.setText(s); t.setTextColor(INK); t.setTextSize(size);
        t.setGravity(Gravity.CENTER); t.setPadding(dp(8),dp(8),dp(8),dp(8));
        return t;
    }
    private Button button(String s,View.OnClickListener fn){
        Button b=new Button(this);
        b.setText(s); b.setTextColor(GREEN); b.setBackgroundColor(WHITE);
        b.setAllCaps(false); b.setTextSize(15); b.setOnClickListener(fn);
        return b;
    }
    private void pad(View v){
        v.setOnApplyWindowInsetsListener((view,i)->{
            view.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),
                    i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
            return i.consumeSystemWindowInsets();
        });
    }
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        pref=getSharedPreferences("private-counter",MODE_PRIVATE);
        bn=pref.getBoolean("bn",false);
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::back);
        LinearLayout root=col();
        root.setBackgroundColor(WHITE);
        if(Build.VERSION.SDK_INT>=30){ getWindow().setDecorFitsSystemWindows(false); pad(root); }
        loader=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        root.addView(loader,-1,dp(3));
        frame=new FrameLayout(this);
        root.addView(frame,new LinearLayout.LayoutParams(-1,0,1f));
        offline=counter();
        try{web=new WebView(this);configure();frame.addView(web,-1,-1);}
        catch(RuntimeException ex){web=null;}
        frame.addView(offline,-1,-1);
        LinearLayout tabs=new LinearLayout(this);
        home=button("Remembrance24",v->{if(web!=null){if(failed)load();show(false);}else external(Uri.parse(ORIGIN));});
        tasbih=button(tr("Offline tasbih","অফলাইন তাসবিহ"),v->{if(web!=null)syncLanguage(); show(true);});
        lang=button(bn?"English":"বাংলা",v->{
            language(!bn);
            if(web!=null&&!failed)web.loadUrl(ORIGIN+"/?lang="+(bn?"bn":"en"));
        });
        tabs.addView(home,new LinearLayout.LayoutParams(0,-1,1f));
        tabs.addView(tasbih,new LinearLayout.LayoutParams(0,-1,1f));
        tabs.addView(lang,new LinearLayout.LayoutParams(dp(80),-1));
        root.addView(tabs,-1,dp(54));
        setContentView(root);
        show(web==null||pref.getBoolean("offline",false));
        if(web!=null)load();
    }
    private void load(){
        failed=false;
        state.setText(tr("Private counter · This device only","ব্যক্তিগত গণনা · কেবল এই ডিভাইসে"));
        web.loadUrl(ORIGIN+"/?lang="+(bn?"bn":"en"));
    }
    private void show(boolean local){
        if(web!=null)web.setVisibility(local?View.GONE:View.VISIBLE);
        offline.setVisibility(local?View.VISIBLE:View.GONE);
        lang.setVisibility(local?View.VISIBLE:View.GONE);
        tasbih.setBackgroundColor(local?0xffdef3e7:WHITE);
        home.setBackgroundColor(local?WHITE:0xffdef3e7);
        pref.edit().putBoolean("offline",local&&!failed).apply();
    }
    private View counter(){
        ScrollView outer=new ScrollView(this);
        outer.setFillViewport(true);
        LinearLayout v=col(); v.setBackgroundColor(0xfff5f9f4);
        v.setPadding(dp(22),dp(22),dp(22),dp(22));
        outer.addView(v,-1,-2);
        TextView title=label(tr("Offline tasbih","অফলাইন তাসবিহ"),33);
        title.setTypeface(Typeface.SERIF,Typeface.BOLD); v.addView(title);
        state=label(tr("Private counter · This device only","ব্যক্তিগত গণনা · কেবল এই ডিভাইসে"),15);v.addView(state);
        v.addView(label("لَا إِلَٰهَ إِلَّا اللَّهُ",32));
        count=label(number(pref.getLong("count",0)),48);
        count.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        v.addView(count);
        Button plus=button("+",view->{
            long n=pref.getLong("count",0)+1;
            pref.edit().putLong("count",n).apply(); count.setText(number(n));
            if(n%33==0)view.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
        });
        GradientDrawable circle=new GradientDrawable();
        circle.setShape(GradientDrawable.OVAL); circle.setColor(GREEN);
        plus.setBackground(circle);plus.setTextSize(52);plus.setTextColor(WHITE);
        plus.setContentDescription(tr("Record one recitation","একটি পাঠ যোগ করুন"));
        v.addView(plus,dp(136),dp(136));
        v.addView(label(tr("Saved until you reset. Separate from community totals.","শূন্য না করা পর্যন্ত গণনা সংরক্ষিত থাকবে। এটি কমিউনিটির মোট গণনায় যুক্ত হবে না।"),14));
        v.addView(button(tr("Reset count","গণনা শূন্য করুন"),view->new AlertDialog.Builder(this)
            .setMessage(tr("Reset this offline counter?","অফলাইন গণনা শূন্য করবেন?"))
            .setNegativeButton(tr("Cancel","বাতিল"),null).setPositiveButton(tr("Reset","শূন্য করুন"),(d,i)->{
                pref.edit().putLong("count",0).apply(); count.setText(number(0));
            }).show()));
        return outer;
    }
    private static boolean trusted(Uri u){
        return u!=null&&"https".equals(u.getScheme())&&HOST.equals(u.getEncodedAuthority());
    }
    private void external(Uri u){
        if(u==null||!"https".equals(u.getScheme()))return;
        try {startActivity(new Intent(Intent.ACTION_VIEW,u).addCategory(Intent.CATEGORY_BROWSABLE));}
        catch(ActivityNotFoundException e){Toast.makeText(this,tr("No browser available","ব্রাউজার পাওয়া যায়নি"),Toast.LENGTH_SHORT).show();}
    }
    private void unavailable(){
        failed=true;
        state.setText(tr("Site unavailable · Tap Remembrance24 to retry","সাইট খোলা যায়নি · আবার চেষ্টা করতে Remembrance24 চাপুন"));
        show(true);
    }
    private void configure(){
        WebView.setWebContentsDebuggingEnabled(false);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        s.setSafeBrowsingEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);
        s.setAllowUniversalAccessFromFileURLs(false);s.setAllowFileAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setUserAgentString(s.getUserAgentString()+" Remembrance24Android/1.3");
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                if(!"GET".equals(req.getMethod()) || !(ORIGIN+"/azan-v13.mp3").equals(req.getUrl().toString())) return null;
                try{
                    java.io.InputStream in=getAssets().open("azan-v13.mp3");
                    java.util.Map<String,String> headers=new java.util.HashMap<>();
                    headers.put("Content-Length",Integer.toString(in.available()));
                    headers.put("Content-Type","audio/mpeg");
                    headers.put("Accept-Ranges","none");
                    return new WebResourceResponse("audio/mpeg",null,200,"OK",headers,in);
                }catch(java.io.IOException missing){return null;}
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req){
                Uri u=req.getUrl();
                if(trusted(u))return false;
                if(req.isForMainFrame()&&req.hasGesture())external(u);
                return true;
            }
            @Override public void onReceivedSslError(WebView v,SslErrorHandler h,SslError e){h.cancel();}
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
                if(r.isForMainFrame())unavailable();
            }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse e){
                if(r.isForMainFrame()&&e.getStatusCode()>=500)unavailable();
            }
            @Override public void onPageFinished(WebView v,String url){if(trusted(Uri.parse(url)))syncLanguage();CookieManager.getInstance().flush();}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onProgressChanged(WebView v,int n){loader.setProgress(n);loader.setVisibility(n>=100?View.INVISIBLE:View.VISIBLE);}
            @Override public void onPermissionRequest(PermissionRequest request){request.deny();}
            @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback callback){
                if(!trusted(Uri.parse(origin))||pending!=null){callback.invoke(origin,false,false);return;}
                if(checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED){
                    callback.invoke(origin,true,false);return;
                }
                pending=callback;locationOrigin=origin;
                requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION},101);
            }
            @Override public void onGeolocationPermissionsHidePrompt(){pending=null;}
        });
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
        super.onRequestPermissionsResult(code,permissions,results);
        if(code==101&&pending!=null){
            pending.invoke(locationOrigin,results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED,false); pending=null;
        }
    }
    @Override public void onBackPressed(){back();}
    @Override protected void onPause(){if(web!=null){web.onPause();CookieManager.getInstance().flush();}super.onPause();}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override protected void onDestroy(){
        if(web!=null){((ViewGroup)web.getParent()).removeView(web);web.destroy();}
        super.onDestroy();
    }
}
