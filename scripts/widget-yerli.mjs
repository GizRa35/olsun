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
    StaticConfiguration(kind: ${JSON.stringify(w.name)}, provider: OlsunProvider(pano: ${w.name === 'OlsunPano'})) { entry in
      OlsunView(entry: entry)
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
