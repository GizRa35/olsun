#!/bin/bash
mkdir -p shots
APP=$(find ios/build/Build/Products/Release-iphonesimulator -maxdepth 1 -name '*.app' | head -1)
ID=$(xcrun simctl list devices available -j | python3 -c "import json,sys;d=json.load(sys.stdin)['devices'];print([x['udid'] for k in sorted(d) for x in d[k] if 'iPhone' in x['name'] and 'Pro' in x['name']][-1])")
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b
xcrun simctl install "$ID" "$APP"
xcrun simctl launch --stdout=/tmp/o.txt --stderr=/tmp/e.txt "$ID" com.gizra35.olsun
for k in $(seq 1 18); do sleep 4; xcrun simctl io "$ID" screenshot --type=jpeg "shots/$(printf %02d $k).jpg" >/dev/null 2>&1; done
sleep 80
xcrun simctl spawn "$ID" log show --last 6m --predicate 'process == "Olsun"' --style compact 2>/dev/null | grep -E "OLSUN|ExceptionsManager|Unhandled|widget" | head -60 > shots/log.txt
cat /tmp/o.txt /tmp/e.txt >> shots/log.txt 2>/dev/null
D=$(xcrun simctl get_app_container "$ID" com.gizra35.olsun data)
find "$D" -name '*.mp4' -exec cp {} shots/video.mp4 \;
G=$(xcrun simctl get_app_container "$ID" com.gizra35.olsun groups 2>/dev/null | awk '{print $2}' | head -1); find "$G" -name 'olsun-*.jpg' -exec cp {} shots/ \;
ls -la shots
