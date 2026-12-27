// expo prebuild sonrası çalışır: expo-widgets'ın JavaScript ile çizen iPhone widget'larını,
// görseli doğrudan dosyadan okuyan yerel SwiftUI widget'larıyla değiştirir.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo;
const plug = app.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-widgets')[1];
const dir = path.join(root, 'ios', 'ExpoWidgetsTarget');
if (!fs.existsSync(dir)) throw new Error('ios/ExpoWidgetsTarget yok: önce expo prebuild çalışmalı');

const shared = fs.readFileSync(path.join(root, 'scripts/widget-yerli/Olsun.swift.txt'), 'utf8').replace('__GROUP__', plug.groupIdentifier);
let first = true;
for (const w of plug.widgets) {
  const fams = (w.ios?.supportedFamilies ?? w.supportedFamilies ?? ['systemSmall']).map((f) => '.' + f).join(', ');
  const margins = w.ios?.contentMarginsDisabled ?? w.contentMarginsDisabled;
  const src = `${first ? shared : 'import WidgetKit\nimport SwiftUI\n'}
struct ${w.name}: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: ${JSON.stringify(w.name + 'Yerli')}, provider: OlsunProvider(pano: ${w.name === 'OlsunPano'})) { entry in
      OlsunView(entry: entry, pano: ${w.name === 'OlsunPano'})
    }
    .configurationDisplayName(${JSON.stringify(w.displayName)})
    .description(${JSON.stringify(w.description)})
    .supportedFamilies([${fams}])${margins ? '\n    .contentMarginsDisabled()' : ''}
  }
}
`;
  const file = path.join(dir, `${w.name}.swift`);
  if (!fs.existsSync(file)) throw new Error(`${file} yok`);
  fs.writeFileSync(file, src);
  console.log('yerli widget yazıldı:', w.name);
  first = false;
}

// Widget'ı React Native'den ayır: gerçek iPhone widget'lara ~30 MB bellek verir; React/Hermes
// çerçeveleri yüklenince sistem widget'ı kapatıyor ve gri kutu kalıyordu.
const names = plug.widgets.map((w) => `    ${w.name}()`).join('\n');
fs.writeFileSync(path.join(dir, 'index.swift'), `import WidgetKit
import SwiftUI

@main
struct OlsunWidgetBundle: WidgetBundle {
  var body: some Widget {
${names}
  }
}
`);
console.log('index.swift: yalnız Olsun widgetları');

const podfile = path.join(root, 'ios', 'Podfile');
let pod = fs.readFileSync(podfile, 'utf8');
const reqLine = pod.split('\n').find((l) => l.includes('expo-widgets/package.json') && l.includes('scripts/autolinking'));
const start = reqLine ? pod.indexOf(reqLine) : -1;
const tgt = pod.indexOf('target "ExpoWidgetsTarget" do');
if (start >= 0 && tgt > start) {
  // hedef bloğu: "target ... do" ile başlayıp en dıştaki "end" ile biter
  const lines = pod.slice(tgt).split('\n');
  let depth = 0, n = 0;
  for (; n < lines.length; n++) {
    const l = lines[n].trim();
    if (/\bdo(\s*\|.*\|)?$/.test(l) || /^(if|unless|case|begin|def)\b/.test(l)) depth++;
    if (l === 'end') { depth--; if (depth === 0) break; }
  }
  const endIdx = tgt + lines.slice(0, n + 1).join('\n').length;
  pod = pod.slice(0, start) + pod.slice(endIdx);
  pod = pod.replace(/^\s*expo_widgets_post_install\(installer\)\s*\n/m, '');
  fs.writeFileSync(podfile, pod);
  console.log('Podfile: widget hedefinden React Native çıkarıldı');
} else throw new Error('Podfile içinde ExpoWidgetsTarget bloğu bulunamadı');
