from PIL import Image, ImageDraw
import os
os.makedirs("assets", exist_ok=True)
im = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
# Original pixel-art grass-and-dirt cube icon
d.polygon([(128,18),(232,72),(128,128),(24,72)], fill="#66b83f")
d.polygon([(24,72),(128,128),(128,238),(24,178)], fill="#80502d")
d.polygon([(128,128),(232,72),(232,178),(128,238)], fill="#5c3825")
for x,y,c in [(62,70,"#4d9d35"),(103,52,"#80cc4d"),(154,54,"#4e9e34"),(190,76,"#75c848"),(48,91,"#9a683c"),(85,116,"#684026"),(64,151,"#684026"),(101,188,"#9a683c"),(162,151,"#3e2b20"),(194,126,"#80502d"),(164,197,"#80502d")]:
    d.rectangle((x,y,x+12,y+12), fill=c)
im.save("assets/minecraft.png")
im.save("assets/minecraft.ico", sizes=[(256,256),(128,128),(64,64),(48,48),(32,32),(16,16)])