package studio.roama.cascades;
import android.app.Activity;
import android.content.res.Configuration;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.ViewGroup;
import android.widget.Button;
import android.view.KeyEvent;
import android.view.InputDevice;
import android.view.MotionEvent;
import static android.view.KeyEvent.*;
import android.webkit.*;
import android.util.Log;
public class Main extends Activity {
 WebView view;
 private final Handler ui = new Handler(Looper.getMainLooper());
 private final Runnable failed = this::showRecovery;
 private boolean graphicsLost;
 boolean held;
 // Only the initial down edge of the physical A key confirms an order.
 private final android.util.SparseBooleanArray heldA = new android.util.SparseBooleanArray();
 public void onCreate(Bundle state){
  super.onCreate(state);
  view=new WebView(this);
  view.setBackgroundColor(0xff17304c);
  view.getSettings().setJavaScriptEnabled(true);
  view.getSettings().setMediaPlaybackRequiresUserGesture(false);
  view.getSettings().setDomStorageEnabled(true);
  // The page is whole in the package. The network is only for a note the player sends.
  view.getSettings().setBlockNetworkLoads(false);
  view.getSettings().setAllowFileAccess(false);
  view.getSettings().setAllowContentAccess(false);
  view.setSoundEffectsEnabled(false);
  view.setSystemUiVisibility(5894);
  boolean paired = false;
  for (int id : InputDevice.getDeviceIds()) {
   InputDevice device = InputDevice.getDevice(id);
   if (device != null && device.supportsSource(InputDevice.SOURCE_JOYSTICK) && controller(device)) paired = true;
  }
  int uiMode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_TYPE_MASK;
  boolean tv = uiMode == Configuration.UI_MODE_TYPE_TELEVISION ||
      getPackageManager().hasSystemFeature("android.software.leanback");
  String gameUrl = "file:///android_asset/kingdoms.html?native" +
      (tv ? "&tv" : "&touch") + (paired ? "&pad" : "") +
      // Only a copy no store installed counts as a test build.
      "&channel=" + (getPackageManager().getInstallerPackageName(getPackageName()) == null ? "test" : "store");
  boolean benchmark = getIntent().getBooleanExtra("benchmark",false);
  view.setWebViewClient(new WebViewClient(){
   @Override public boolean onRenderProcessGone(WebView dead, RenderProcessGoneDetail detail) {
    Log.e("Cascades", "Renderer exited, crashed=" + detail.didCrash());
    if (dead == view) showRecovery();
    return true;
   }
  });
  view.setWebChromeClient(new WebChromeClient(){
   public boolean onConsoleMessage(ConsoleMessage msg){
    if (view == null) return true;
    if ("Skies graphics lost".equals(msg.message())) {
     graphicsLost = true;
     ui.removeCallbacks(failed);
     ui.postDelayed(failed, 4000);
    } else if ("Skies graphics restored".equals(msg.message())) {
     ui.removeCallbacks(failed);
     graphicsLost = false;
    } else if ("Skies graphics unavailable".equals(msg.message())) {
     ui.post(failed);
    }
    if (benchmark && "MapBench finished".equals(msg.message())) {
     view.post(() -> view.loadUrl(gameUrl));
    }
    Log.i("Cascades",msg.message());return true;
   }
  });
  setContentView(view);
  if(benchmark)view.loadUrl(gameUrl+"&test&benchmark");
  else if(!getIntent().getBooleanExtra("profile",false)&&!getIntent().getBooleanExtra("editor",false))view.loadUrl(gameUrl);
  else view.loadUrl("file:///android_asset/index.html?tv"+(getIntent().getBooleanExtra("profile",false)?"&profile":"")+(getIntent().getBooleanExtra("compare",false)?"&compare":""));
 }
 private void releaseView() {
  ui.removeCallbacks(failed);
  if (view == null) return;
  WebView old = view;
  view = null;
  old.removeCallbacks(publish);
  if (old.getParent() instanceof ViewGroup) ((ViewGroup)old.getParent()).removeView(old);
  old.destroy();
 }
 // A GPU reset can leave JavaScript running behind a blank compositor.
 // Keep a native way back to the saved match even if WebView cannot draw.
 private void showRecovery() {
  if (view == null || isFinishing() || isDestroyed()) return;
  releaseView();
  Button retry = new Button(this);
  retry.setBackgroundColor(0xff102336);
  retry.setTextColor(0xffffda8b);
  retry.setAllCaps(false);
  retry.setTextSize(20);
  retry.setText("Shattered Skies\n\nGraphics interrupted.\nSelect to reopen the game from the main menu.\nUnconfirmed moves will be lost.");
  retry.setOnClickListener(v -> recreate());
  setContentView(retry);
  retry.requestFocus();
 }
 @Override protected void onDestroy() {
  releaseView();
  super.onDestroy();
 }
 private void send(String action, boolean pad) {

  view.evaluateJavascript("window.tvAction?.('" + action + "'," + pad + ")",
    "back".equals(action) ? result -> { if ("false".equals(result)) finish(); } : null);
 }

 // Some TV remotes advertise GAMEPAD or JOYSTICK even without face buttons.
 private InputDevice lastDevice;
 private boolean hasButtons;
 private boolean controller(InputDevice device) {
  if (device == null) return false;
  if (device != lastDevice) {
   lastDevice = device;
   boolean[] keys = device.hasKeys(KEYCODE_BUTTON_A, KEYCODE_BUTTON_B);
   hasButtons = keys[0] && keys[1];
  }
  return hasButtons;
 }

 @Override public boolean dispatchKeyEvent(KeyEvent e) {
  if (view == null) return super.dispatchKeyEvent(e);
  if (graphicsLost) return true;
  String action;
  int code = e.getKeyCode();
  boolean pad = code >= KEYCODE_BUTTON_A && code <= KEYCODE_BUTTON_MODE;
  switch (code) {
   case KEYCODE_DPAD_UP: action = "up"; break;
   case KEYCODE_DPAD_DOWN: action = "down"; break;
   case KEYCODE_DPAD_LEFT: action = "left"; break;
   case KEYCODE_DPAD_RIGHT: action = "right"; break;
   case KEYCODE_BUTTON_A:
    int device = e.getDeviceId();
    if (e.getAction() == ACTION_UP) heldA.delete(device);
    else if (e.getAction() == ACTION_DOWN && !heldA.get(device)) {
     heldA.put(device, true);
     if (e.getRepeatCount() == 0 && !e.isCanceled()) send("tour", true);
    }
    return true;
   case KEYCODE_BUTTON_B: case KEYCODE_BACK: action = "back"; break;
   case KEYCODE_BUTTON_X: case KEYCODE_MENU: action = "seed"; break;
   case KEYCODE_BUTTON_Y:
    if (pending) {
     view.removeCallbacks(publish);
     publish.run();
    }
    action = "map"; break;
   case KEYCODE_BUTTON_L1: action = "lb"; break;
   case KEYCODE_BUTTON_R1: action = "rb"; break;
   case KEYCODE_BUTTON_THUMBR: action = "recenter"; break;
   case KEYCODE_BUTTON_START: action = "menu"; break;
   case KEYCODE_DPAD_CENTER: case KEYCODE_ENTER:
    // Grip keys on some pads send Enter or Center. Only remotes use these.
    if (controller(e.getDevice())) return true;
    if (e.getAction() == ACTION_DOWN) {
     if (e.getRepeatCount() == 0) held = false;
     if (!held && (e.isLongPress() || e.getEventTime() - e.getDownTime() >= 450)) {
      held = true;
      send("capture", false);
     }
    } else if (!held && !e.isCanceled()) {
     send(e.getEventTime() - e.getDownTime() >= 450 ? "capture" : "tour", false);
    }
    return true;
   default:
    // Do not let WebView translate spare controller buttons to focused clicks.
    if (KeyEvent.isGamepadButton(code)) return true;
    return super.dispatchKeyEvent(e);
  }
  if (e.getAction() == ACTION_DOWN && e.getRepeatCount() == 0) {
   send(action, pad || e.isFromSource(InputDevice.SOURCE_GAMEPAD) || controller(e.getDevice()));
  }
  return true;
 }

 // Send the newest sample once per display frame. A held stick may go
 // quiet, so refresh it until the controller disconnects or loses focus.
 private int stickId, seenAxes;
 private void checkInput(int bit, int amount, String name) {
  if ((seenAxes & bit) == 0 && amount > 28) {
   seenAxes |= bit;
   Log.i("Cascades", "Active input: " + name);
  }
 }
 private boolean pending, active;
 private final int[] axes = new int[8];
 private final Runnable publish = new Runnable() {
  @Override public void run() {
   pending = false;
   if (!hasWindowFocus() || InputDevice.getDevice(stickId) == null) {
    stopStick();
    return;
   }
   view.evaluateJavascript("window.tvAxes?.(" + java.util.Arrays.toString(axes) + ")", null);
   if (active) view.postDelayed(this, 160);
  }
 };
 private void stopStick() {
  pending = active = false;
  if (view == null) return;
  view.removeCallbacks(publish);
  view.evaluateJavascript("window.tvAxes?.([])", null);
 }
 private int axis(MotionEvent e, int axis) {
  return Math.round(100 * e.getAxisValue(axis));
 }
 @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
  if (view == null || graphicsLost) return super.dispatchGenericMotionEvent(e);
  if (e.getAction() != MotionEvent.ACTION_MOVE ||
      !e.isFromSource(InputDevice.SOURCE_JOYSTICK) || !controller(e.getDevice()))
   return super.dispatchGenericMotionEvent(e);

  stickId = e.getDeviceId();
  axes[0] = axis(e, MotionEvent.AXIS_X);
  axes[1] = axis(e, MotionEvent.AXIS_Y);
  axes[2] = axis(e, MotionEvent.AXIS_Z);
  axes[3] = axis(e, MotionEvent.AXIS_RZ);
  axes[4] = Math.max(axis(e, MotionEvent.AXIS_LTRIGGER), axis(e, MotionEvent.AXIS_BRAKE));
  axes[5] = Math.max(axis(e, MotionEvent.AXIS_RTRIGGER), axis(e, MotionEvent.AXIS_GAS));
  int oldX=axes[6], oldY=axes[7];
  axes[6] = axis(e, MotionEvent.AXIS_HAT_X);
  axes[7] = axis(e, MotionEvent.AXIS_HAT_Y);
  checkInput(1, Math.abs(axes[0])+Math.abs(axes[1]), "left stick");
  checkInput(2, Math.abs(axes[2])+Math.abs(axes[3]), "right stick");
  checkInput(4, axes[4], "left trigger");
  checkInput(8, axes[5], "right trigger");
  checkInput(16, Math.abs(axes[6])+Math.abs(axes[7]), "D-pad");
  boolean moving = false;
  for (int v : axes) if (Math.abs(v) > 8) moving = true;
  if (!moving && !active) return true;
  active = moving;
  if (oldX != axes[6] || oldY != axes[7]) {
   view.removeCallbacks(publish);
   publish.run();
  } else if (!pending) {
   pending = true;
   view.removeCallbacks(publish);
   view.postOnAnimation(publish);
  }
  return true;
 }

 @Override public void onWindowFocusChanged(boolean focused) {
  super.onWindowFocusChanged(focused);
  if (!focused && view != null) { heldA.clear(); stopStick(); }
 }
 @Override public void onPause(){stopStick();if(view != null)view.onPause();super.onPause();}
 @Override public void onResume(){super.onResume();if(view != null)view.onResume();}
}
