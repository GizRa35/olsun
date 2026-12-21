#!/bin/bash
mkdir -p shots
APP=$(find ios/build/Build/Products/Release-iphonesimulator -maxdepth 1 -name '*.app' | head -1)
ID=$(xcrun simctl list devices available -j | python3 -c "import json,sys;d=json.load(sys.stdin)['devices'];print([x['udid'] for k in sorted(d) for x in d[k] if 'iPhone' in x['name'] and 'Pro' in x['name']][-1])")
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b
xcrun simctl install "$ID" "$APP"
xcrun simctl launch --console-pty "$ID" com.gizra35.olsun > shots/log.txt 2>&1 &
sleep 25; xcrun simctl io "$ID" screenshot shots/01-acilis.png
xcrun simctl openurl "$ID" "olsun://deneme-video"; sleep 90; xcrun simctl io "$ID" screenshot shots/02-video.png
D=$(xcrun simctl get_app_container "$ID" com.gizra35.olsun data)
find "$D" -name '*.mp4' -exec cp {} shots/ \; ; find "$D/.." -name 'olsun-*.jpg' | head
tail -60 shots/log.txt
