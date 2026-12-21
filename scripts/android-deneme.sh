#!/bin/bash
# Sanal telefonda uygulamayı gezer; metne göre dokunur, ekran görüntüsü alır.
mkdir -p shots
P=com.gizra35.olsun
n=0
shot(){ n=$((n+1)); adb exec-out screencap -p > "shots/$(printf %02d $n)-$1.png"; }
tapt(){ # metin ya da etikete dokun
  adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb pull /sdcard/u.xml /tmp/u.xml >/dev/null 2>&1
  xy=$(python3 - "$1" <<'P'
import sys,re,xml.etree.ElementTree as E
q=sys.argv[1]
for n in E.parse('/tmp/u.xml').iter('node'):
    if q==n.get('text') or n.get('content-desc','').startswith(q):
        a=list(map(int,re.findall(r'\d+',n.get('bounds')))); print((a[0]+a[2])//2,(a[1]+a[3])//2); break
P
)
  if [ -z "$xy" ]; then echo "BULUNAMADI: $1"; return 1; fi
  echo "dokun: $1 ($xy)"; adb shell input tap $xy; sleep "${2:-2}"
}
adb install out/olsun-deneme.apk
adb logcat -c
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null; sleep 14; shot acilis
tapt "Make my board" 2; shot secim
for g in "A trip to Italy" "Seeing Paris" "A job I love" "Starting my own business"; do tapt "$g" 1; done
tapt "Pin to my board (4)" 3; shot hazir
tapt "Remind me" 3; shot izin; tapt "Allow" 3; shot pano
tapt "A trip to Italy" 3; shot kart; tapt "Check the passport date" 2; shot adim
tapt "Close" 2; shot pano2
tapt "Edit" 3; shot duzenle
adb shell input swipe 300 700 380 900 600; sleep 1; shot surukle
tapt "Sticker" 2; tapt "Sticker kalp" 2; shot cikartma; tapt "Done" 2
tapt "Focus" 5; shot odak; sleep 5; shot odak2; tapt "Close" 2
tapt "Today" 2; shot bugun
tapt "Settings" 2; shot ayar
# Pro özelliklerini denemek için yalnızca deneme derlemesinde açılan bağlantı
adb shell am start -a android.intent.action.VIEW -d "olsun://deneme-video" $P >/dev/null; sleep 75; shot video
adb root; sleep 4
V=$(adb shell "ls /data/data/$P/cache/*.mp4" | tr -d "\r" | head -1); [ -n "$V" ] && adb pull "$V" shots/video.mp4
adb pull /data/data/$P/files shots/files >/dev/null 2>&1
adb shell dumpsys alarm | grep -c "$P" 
adb shell dumpsys appwidget | grep -i olsun | head
adb logcat -d | grep -E "ReactNativeJS|AndroidRuntime|OLSUN|expo.modules.widgets" | tail -80 | tee shots/log.txt
