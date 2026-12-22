import android.view.*;
import android.graphics.*;
import android.webkit.*;
import java.io.*;
import org.junit.*;
import static org.junit.Assert.*;
import org.robolectric.annotation.*;
import org.robolectric.*;
import site.hatchable.remembrance24.MainActivity;
@Config(sdk=34, manifest=Config.NONE,qualifiers="w360dp-h640dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class LayoutTest extends MainTest {
 void draw(String name) throws Exception {
  View v=a.findViewById(android.R.id.content);
  v.measure(View.MeasureSpec.makeMeasureSpec(1080,View.MeasureSpec.EXACTLY),View.MeasureSpec.makeMeasureSpec(1920,View.MeasureSpec.EXACTLY));
  v.layout(0,0,1080,1920);
  Bitmap bitmap=Bitmap.createBitmap(1080,1920,Bitmap.Config.ARGB_8888);
  v.draw(new Canvas(bitmap));
  try(FileOutputStream f=new FileOutputStream(name+".png")){bitmap.compress(Bitmap.CompressFormat.PNG,100,f);}
 }
 @Test public void drawViews()throws Exception{
  click("Offline tasbih");for(int i=0;i<33;i++)click("+");draw("offline-en");click("বাংলা");draw("offline-bn");
 }
 @Test public void syncFromWeb()throws Exception{
  String origin="https://remembrance24.hatchable.site/";
  CookieManager.getInstance().setCookie(origin,"r24_lang=bn; Path=/; Secure; SameSite=Strict");
  click("Offline tasbih");click("+");assertEquals("১",count());click("English");assertEquals("1",count());
 }
}
