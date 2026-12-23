import fs from 'node:fs';
import path from 'node:path';

const targetApi = Number(process.env.ANDROID_TARGET_API || '37');
const minApi = Number(process.env.ANDROID_MIN_API || '24');
const appVersionName = process.env.APP_VERSION_NAME || '1.0.0';
const appVersionCode = Number(process.env.APP_VERSION_CODE || '1');

const rootDir = process.cwd();
const androidDir = path.join(rootDir, 'android');

if (!fs.existsSync(androidDir)) {
  console.error('Folder android/ tidak ditemukan. Jalankan "npx cap add android" terlebih dahulu.');
  process.exit(1);
}

// 1. Update android/variables.gradle (Android 17 = API 37)
const varsPath = path.join(androidDir, 'variables.gradle');
if (fs.existsSync(varsPath)) {
  let vars = fs.readFileSync(varsPath, 'utf8');
  vars = vars.replace(/minSdkVersion\s*=\s*\d+/g, `minSdkVersion = ${minApi}`);
  vars = vars.replace(/compileSdkVersion\s*=\s*\d+/g, `compileSdkVersion = ${targetApi}`);
  vars = vars.replace(/targetSdkVersion\s*=\s*\d+/g, `targetSdkVersion = ${targetApi}`);
  fs.writeFileSync(varsPath, vars, 'utf8');
  console.log(`Updated variables.gradle -> minSdk=${minApi}, compileSdk=${targetApi}, targetSdk=${targetApi}`);
}

// 2. Update android/app/build.gradle version metadata & explicit SDK fallback safety
const appGradlePath = path.join(androidDir, 'app', 'build.gradle');
if (fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${appVersionCode}`);
  gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${appVersionName}"`);
  gradle = gradle.replace(/compileSdk\s+\d+/, `compileSdk ${targetApi}`);
  gradle = gradle.replace(/targetSdk\s+\d+/, `targetSdk ${targetApi}`);
  gradle = gradle.replace(/minSdk\s+\d+/, `minSdk ${minApi}`);
  fs.writeFileSync(appGradlePath, gradle, 'utf8');
  console.log(`Updated app/build.gradle -> v${appVersionName} (${appVersionCode})`);
}

// 3. Patch AndroidManifest.xml for landscape 16:9 game, hardware acceleration & permissions
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');

  const permissions = [
    'android.permission.INTERNET',
    'android.permission.ACCESS_NETWORK_STATE',
    'android.permission.VIBRATE',
  ];
  for (const perm of permissions) {
    if (!manifest.includes(perm)) {
      manifest = manifest.replace(
        '</manifest>',
        `    <uses-permission android:name="${perm}" />\n</manifest>`
      );
    }
  }

  // Enable WebGL hardware acceleration & Android 17 resizeable large-screen support
  if (!manifest.includes('android:hardwareAccelerated=')) {
    manifest = manifest.replace(
      '<application',
      '<application\n        android:hardwareAccelerated="true"'
    );
  }
  if (!manifest.includes('android:screenOrientation=')) {
    manifest = manifest.replace(
      'android:name=".MainActivity"',
      'android:name=".MainActivity"\n            android:screenOrientation="sensorLandscape"\n            android:resizeableActivity="true"'
    );
  }
  if (!manifest.includes('android:keepScreenOn=')) {
    manifest = manifest.replace(
      '<application',
      '<application\n        android:largeHeap="true"'
    );
  }

  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('Patched AndroidManifest.xml (sensorLandscape, hardwareAccelerated, permissions).');
}

// 4. Patch MainActivity.java for immersive fullscreen & WebView audio autoplay
function findMainActivity(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(full);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java') {
      return full;
    }
  }
  return null;
}

const mainJavaPath = findMainActivity(path.join(androidDir, 'app', 'src', 'main', 'java'));
if (mainJavaPath) {
  let pkg = 'com.spiderme.com';
  const orig = fs.readFileSync(mainJavaPath, 'utf8');
  const m = orig.match(/package\s+([a-zA-Z0-9_.]+);/);
  if (m) pkg = m[1];

  const mainJava = `package ${pkg};

import android.os.Bundle;
import android.webkit.WebSettings;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applyImmersiveFullscreen();
        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebSettings settings = this.bridge.getWebView().getSettings();
            settings.setDomStorageEnabled(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setDatabaseEnabled(true);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveFullscreen();
        }
    }

    private void applyImmersiveFullscreen() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.hide(WindowInsetsCompat.Type.systemBars());
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
        }
    }
}
`;
  fs.writeFileSync(mainJavaPath, mainJava, 'utf8');
  console.log(`Updated ${path.relative(rootDir, mainJavaPath)} (immersive fullscreen + audio autoplay).`);
}

// 5. Force APK launcher display name to "Spiderme"
const resDir = path.join(androidDir, 'app', 'src', 'main', 'res');
const stringsPath = path.join(resDir, 'values', 'strings.xml');
if (fs.existsSync(stringsPath)) {
  const stringsXml = `<?xml version='1.0' encoding='utf-8'?>
<resources>
    <string name="app_name">Spiderme</string>
    <string name="title_activity_main">Spiderme</string>
    <string name="package_name">com.spiderme.com</string>
    <string name="custom_url_scheme">com.spiderme.com</string>
</resources>
`;
  fs.writeFileSync(stringsPath, stringsXml, 'utf8');
  console.log('Updated strings.xml -> Spiderme');
}

// Set adaptive icon background to deep Spiderme navy
const bgColorPath = path.join(resDir, 'values', 'ic_launcher_background.xml');
fs.mkdirSync(path.dirname(bgColorPath), { recursive: true });
fs.writeFileSync(
  bgColorPath,
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#081128</color>\n</resources>\n`,
  'utf8'
);

// 6. Copy Spiderme launcher icons from public/pwa-512x512.png into mipmap-* folders
const iconSrc = path.join(rootDir, 'public', 'pwa-512x512.png');
if (fs.existsSync(resDir) && fs.existsSync(iconSrc)) {
  const mipmapDirs = fs
    .readdirSync(resDir)
    .filter((d) => d.startsWith('mipmap-') && !d.includes('anydpi'));
  for (const dir of mipmapDirs) {
    const targetDir = path.join(resDir, dir);
    fs.copyFileSync(iconSrc, path.join(targetDir, 'ic_launcher.png'));
    fs.copyFileSync(iconSrc, path.join(targetDir, 'ic_launcher_round.png'));
    fs.copyFileSync(iconSrc, path.join(targetDir, 'ic_launcher_foreground.png'));
  }
  console.log(`Copied Spiderme launcher icon to ${mipmapDirs.length} mipmap folders.`);
}
