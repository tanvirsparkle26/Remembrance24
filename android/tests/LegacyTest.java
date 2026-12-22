import android.app.*;
import android.content.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import android.net.Uri;
import org.junit.*;
import static org.junit.Assert.*;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowAlertDialog;
import site.hatchable.remembrance24.MainActivity;
@RunWith(RobolectricTestRunner.class)
@Config(sdk={26,30},manifest=Config.NONE)
public class LegacyTest{
 MainActivity a;
 @Before public void open(){a=Robolectric.buildActivity(MainActivity.class).setup().get();}
 Object field(String f)throws Exception{var x=a.getClass().getDeclaredField(f);x.setAccessible(true);return x.get(a);}
 TextView find(View v,String t){
 if(v instanceof Button && ((TextView)v).getText().toString().equals(t))return (TextView)v;
 if(v instanceof ViewGroup)for(int i=0;i<((ViewGroup)v).getChildCount();i++){var r=find(((ViewGroup)v).getChildAt(i),t);if(r!=null)return r;}
 return null;
 }
 void click(String t){TextView v=find(a.getWindow().getDecorView(),t);assertNotNull(t,v);assertTrue(t,v.isShown());assertTrue(t,v.performClick());}
 String count()throws Exception{return ((TextView)field("count")).getText().toString();}
 @Test public void offlineAndLocale()throws Exception{
 click("Offline tasbih");for(int i=0;i<33;i++)click("+");assertEquals("33",count());
 click("বাংলা");assertEquals("৩৩",count());open();assertEquals("৩৩",count());
 assertEquals(View.VISIBLE,((View)field("offline")).getVisibility());
 click("গণনা শূন্য করুন");ShadowAlertDialog.getLatestAlertDialog().getButton(-2).performClick();assertEquals("৩৩",count());
 click("English");click("Reset count");ShadowAlertDialog.getLatestAlertDialog().getButton(-1).performClick();
 org.robolectric.shadows.ShadowLooper.idleMainLooper();assertEquals("0",count());
 }
 @Test public void webSecurity()throws Exception{
 WebView w=(WebView)field("web");assertNotNull(w);WebSettings s=w.getSettings();
 assertFalse(s.getAllowFileAccess());assertFalse(s.getAllowContentAccess());assertEquals(WebSettings.MIXED_CONTENT_NEVER_ALLOW,s.getMixedContentMode());
 var m=a.getClass().getDeclaredMethod("trusted",Uri.class);m.setAccessible(true);
 assertEquals(true,m.invoke(null,Uri.parse("https://remembrance24.hatchable.site/login")));
 for(String u:new String[]{"http://remembrance24.hatchable.site","file:///tmp/x","https://other.example","https://remembrance24.hatchable.site.example"})assertEquals(false,m.invoke(null,Uri.parse(u)));
 }
 @Test public void retryAndBack()throws Exception{
 WebView w=(WebView)field("web");assertNotNull(w);click("Offline tasbih");a.onBackPressed();assertEquals(View.VISIBLE,w.getVisibility());
 var m=a.getClass().getDeclaredMethod("unavailable");m.setAccessible(true);m.invoke(a);
 assertEquals(View.GONE,w.getVisibility());click("+");click("Remembrance24");assertEquals(View.VISIBLE,w.getVisibility());
 assertEquals("1",count());
 }
}
