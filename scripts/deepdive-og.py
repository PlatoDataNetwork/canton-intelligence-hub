"""1200x630 link-preview cards for deep dives (Telegram/X/LinkedIn). Run: python3 scripts/deepdive-og.py [fontdir]"""
import json,sys,textwrap
from PIL import Image,ImageDraw,ImageFont
FD=sys.argv[1] if len(sys.argv)>1 else "/tmp/f/extras/otf"
f=lambda w,s:ImageFont.truetype(f"{FD}/Inter-{w}.otf",s)
SUB={"canton-foundation-deep-dive":"Governance, Super Validators, network activity","digital-asset-deep-dive":"Funding, institutional activity, relationships","hypernative-deep-dive":"Canton Super Validator, technology, people, partners"}
for x in json.load(open("public/canton/research/deepdives-2026.json")):
  im=Image.new("RGB",(1200,630),"#0a0a0a");d=ImageDraw.Draw(im)
  d.rectangle([0,0,1200,8],fill="#e6ff6a")
  d.text((72,70),"INFINITI CANTON RESEARCH · DEEP DIVE",font=f("SemiBold",26),fill="#e6ff6a")
  head,_,tail=x["title"].partition(": ")
  y=140
  for ln in textwrap.wrap(head,22): d.text((72,y),ln,font=f("Bold",76),fill="#ffffff"); y+=88
  for ln in textwrap.wrap(tail,40): d.text((72,y+10),ln,font=f("Regular",40),fill="#bdbdbd"); y+=52
  d.text((72,540),SUB.get(x["id"],""),font=f("Regular",26),fill="#8a8a8a")
  d.text((72,578),"canton.w3ai.io",font=f("SemiBold",26),fill="#e6ff6a")
  d.text((1128,578),"Independent · AI-assisted",font=f("Regular",22),fill="#6a6a6a",anchor="ra")
  im.save(f"public/canton/research/og/{x['id']}.png",optimize=True)
print("ok")
