# שורט: "עיטוש אחד = עין אדומה מדם"

אנימציית תלת-ממד בשוט רציף אחד (three.js, רינדור בכרום ללא GPU). 1080x1920, 30fps, 43.7 שנ'.

1. בתיקיית עבודה: `npm i three`, להוריד ל-`dl/facecap.glb` את
   https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/facecap.glb (מודל הראש, Face Cap)
   ולשים `vo.wav` (הקריינות).
2. `python3 -m http.server 8123`, ואז 4 תהליכים: `node render.js seq 0..3 4 0.85` (כ-4 דקות). תמונה בודדת: `node render.js still 8.05`.
3. `python3 snd.py` (מוזיקה ואפקטים מקוריים, מסונתזים) ואז `bash enc.sh`.

`words.json` = תזמון כל מילה בקריינות. `env.json` = עוצמת הקול לתנועת הפה.
