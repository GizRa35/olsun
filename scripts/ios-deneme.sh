#!/bin/bash
mkdir -p shots
APP=$(find ios/build/Build/Products/Release-iphonesimulator -maxdepth 1 -name '*.app' | head -1)
ID=$(xcrun simctl list devices available -j | python3 -c "import json,sys;d=json.load(sys.stdin)['devices'];print([x['udid'] for k in sorted(d) for x in d[k] if 'iPhone' in x['name'] and 'Pro' in x['name']][-1])")
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b
xcrun simctl install "$ID" "$APP"
(for k in $(seq 1 32); do xcrun simctl io "$ID" screenshot --type=jpeg "shots/$(printf %02d $k).jpg" >/dev/null 2>&1; sleep 2; done) &
SP=$!
xcrun simctl launch "$ID" com.gizra35.olsun
wait $SP
D=$(xcrun simctl get_app_container "$ID" com.gizra35.olsun data)
for k in $(seq 1 60); do grep -q "OLSUN video" "$D/Documents/deneme.txt" 2>/dev/null && break; sleep 5; done
xcrun simctl io "$ID" screenshot --type=jpeg shots/99.jpg
xcrun simctl spawn "$ID" log show --last 6m --predicate 'process == "Olsun"' --style compact 2>/dev/null | grep -E "OLSUN|ExceptionsManager|Unhandled|widget" | head -60 > shots/log.txt
cat "$D/Documents/deneme.txt" >> shots/log.txt
D=$(xcrun simctl get_app_container "$ID" com.gizra35.olsun data)
find "$D" -name '*.mp4' -exec cp {} /tmp/v.mp4 \;
ls -la /tmp/v.mp4 >> shots/log.txt 2>&1
avconvert -s /tmp/v.mp4 -o shots/video.mp4 -p PresetMediumQuality --replace >> shots/log.txt 2>&1
# widget'ı ana ekrana ekle
(which xcodegen || brew install xcodegen) > /dev/null 2>&1
rm -f /tmp/w-*; (cd scripts/widget-test && xcodegen > /dev/null && xcodebuild test -project WidgetTest.xcodeproj -scheme UI -destination "id=$ID" -derivedDataPath /tmp/wt 2>&1 | grep -E "error|passed|failed|Test Case" | head -20) >> shots/log.txt
for f in /tmp/w-*.png; do sips -Z 1100 -s format jpeg "$f" --out "shots/$(basename "$f" .png).jpg" > /dev/null; done; cp /tmp/w-*.txt shots/
xcrun simctl spawn "$ID" log show --last 8m --style compact --predicate 'process CONTAINS "ExpoWidgets" OR (process == "chronod" AND eventMessage CONTAINS "gizra35")' 2>/dev/null | grep -iE "error|fail|exceed|memory|expowidgets|crash" | cut -c1-300 | tail -60 > shots/widget-log.txt
cat "$D/Documents/deneme.txt" >> shots/widget-log.txt
G=$(xcrun simctl get_app_container "$ID" com.gizra35.olsun groups 2>/dev/null | awk '{print $2}' | head -1); find "$G" -name 'olsun-*.jpg' -exec cp {} shots/ \;; cp "$G/ExpoWidgets/olsun-widget.json" shots/ 2>/dev/null || true
ls -la shots
