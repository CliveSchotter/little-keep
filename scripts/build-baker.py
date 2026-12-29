"""Draws the baker who stands beside the bakery, as flat shapes with bold lines like the painted heroes.

  python3 scripts/build-baker.py [folder for the drawings]

Writes assets/game/town/baker.webp: sixteen frames of one slow breath, eight across. The shapes are all in this file; no
outside model or picture is used. Needs pillow, and node with a global playwright and its Chromium to turn the drawings
into pictures.
"""
import math
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "assets/game/town/baker.webp"
FRAMES, COLS, W, H = 16, 8, 205, 260
# The part of the drawing a cell shows. Her boots stand on 1000.
BOX = "-30 -30 820 1040"
BLINKS = (10, 11)
INK = "#2A160D"
out, defs, n = [], [], 0


def wave(t, late=0.0):
    return math.sin((t - late) * math.tau)


def shape(d,fill,shades=(),w=6,ink=INK,extra=''):
    """A filled shape, its shadows and lights cut to its edge, and its line on top."""
    global n; n+=1
    defs.append(f'<clipPath id="c{n}"><path d="{d}"/></clipPath>')
    soft='' if fill=='#FFFDF6' else ' filter="url(#soft)"'
    tone=''.join(f'<path d="{p}" fill="{c}" opacity="{o}"/>' for p,c,o in shades if c!='line')
    lines=''.join(f'<path d="{p}" fill="none" stroke="{INK}" stroke-width="{o}" stroke-linecap="round" opacity=".8"/>' for p,c,o in shades if c=='line')
    out.append(f'<path d="{d}" fill="{fill}"/><g clip-path="url(#c{n})"><g{soft}>{tone}</g>{lines}</g>')
    if w: out.append(f'<path d="{d}" fill="none" stroke="{ink}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round" {extra}/>')
def line(d,w=5,c=INK,o=1): out.append(f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" opacity="{o}"/>')
def oval(x,y,rx,ry,c,w=0,o=1,rot=0): out.append(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{c}" opacity="{o}" transform="rotate({rot} {x} {y})" '+(f'stroke="{INK}" stroke-width="{w}"' if w else '')+'/>')
def ell(x,y,rx,ry): return f'M{x-rx},{y} a{rx},{ry} 0 1,0 {2*rx},0 a{rx},{ry} 0 1,0 {-2*rx},0Z'
def group(t): out.append(f'<g transform="{t}">')
def end(): out.append('</g>')
def grad(i,a,b,x2=0,y2=1): defs.append(f'<linearGradient id="{i}" x1="0" y1="0" x2="{x2}" y2="{y2}"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>')

def gradients():
    grad('skin','#FFD0A0','#F6AE78'); grad('hair','#EE7A2C','#C94F1A'); grad('blue','#3F92CF','#22639E'); grad('cream','#FFF7E2','#F3DFB8'); grad('hat','#FFFFFF','#F6E9CF')
    grad('boot','#8A5230','#5F351D'); grad('wood','#D89A55','#A96A32'); grad('crust','#F0AE55','#C9752B'); grad('wick','#C98A48','#9A5F2B'); grad('gold','#FFD25A','#DC9420')

SKD='#E08E5C'; HD='#A33C12'; HL='#FFA257'; CD='#D9B98A'; BD='#174A7C'; BL='#6DB6E8'

def loaf(x,y,rx,ry,rot,cuts=3):
    group(f'translate({x} {y}) rotate({rot})')
    shape(ell(0,0,rx,ry),'url(#crust)',[(f'M{-rx},{ry*.25} Q0,{ry*.95} {rx},{ry*.1} V{ry*1.2} H{-rx}Z','#9C5218',.45),(ell(-rx*.25,-ry*.55,rx*.5,ry*.18),'#FFE0A0',.55)],6)
    for i in range(cuts):
        c=(i-(cuts-1)/2)*rx*.5; out.append(f'<path d="M{c-7},{-ry*.5} Q{c+13},{-ry*.05} {c-1},{ry*.42} Q{c+1},{-ry*.05} {c-7},{-ry*.5}Z" fill="#FFE9B8" stroke="#9C5218" stroke-width="2.5" stroke-linejoin="round"/>')
    end()
def plait(pts,s=1):
    """Locks that cross over each other down a line of points, then a tie and a tuft."""
    m=len(pts)
    for i,(x,y) in list(enumerate(pts)):
        k=s*(1-.045*i); side=1 if i%2 else -1
        group(f'translate({x} {y}) rotate({side*24}) scale({k})')
        shape('M-34,-22 C-20,-44 26,-42 36,-14 C42,12 18,36 -6,32 C-32,28 -46,2 -34,-22Z','url(#hair)',[('M-40,10 Q0,26 42,-6 V44 H-44Z',HD,.5),('M-22,-22 Q2,-34 22,-18 Q2,-24 -22,-22Z',HL,.9),('M-26,2 Q4,8 28,-8','line',3)],6)
        end()
    x,y=pts[-1]; k=s*(1-.045*m)
    group(f'translate({x} {y+34*k}) scale({k})')
    shape('M-20,8 C-34,34 -22,62 -4,78 C0,64 6,66 10,74 C28,54 32,30 20,8Z','url(#hair)',[('M4,8 Q16,40 6,80 H40 V8Z',HD,.5),('M-6,18 Q-10,38 -4,54','line',3)],6)
    shape('M-24,-6 Q0,6 24,-6 L22,14 Q0,24 -22,14Z','url(#blue)',[('M-24,6 Q0,18 24,6 V30 H-24Z',BD,.6)],6)
    end()
def fist(x,y,rot,flip=1):
    group(f'translate({x} {y}) rotate({rot}) scale({flip} 1)')
    shape('M-36,-30 C-20,-44 24,-42 36,-26 C46,-6 42,24 28,36 C6,46 -24,42 -36,28 C-46,8 -46,-14 -36,-30Z','url(#skin)',[('M-44,18 Q0,30 46,8 V60 H-50Z',SKD,.55)],6)
    for y0 in(-13,5,22): line(f'M-41,{y0} Q-22,{y0+6} -4,{y0}',4)
    shape('M34,-26 C18,-40 -10,-36 -16,-22 C-18,-10 -4,-8 12,-10 C24,-10 38,-10 34,-26Z','url(#skin)',[],5)
    end()



def baker(t, blink):
    """Everything from back to front, `t` of the way through a breath."""
    tilt = 2.6 * wave(t)
    HEAD = f"rotate({tilt - 3} 430 440)"
    BREATH = f"translate(0 816) scale(1 {1 + .014 * wave(t, .05)}) translate(0 -816)"
    group(BREATH)
    # --- behind: hair at the back of the head, apron bow
    group(HEAD)
    shape('M296,250 C268,330 280,420 330,452 L540,452 C556,410 566,320 552,240Z','url(#hair)',[('M280,380 Q430,470 600,370 V480 H270Z',HD,.7)])
    end()
    shape('M548,640 C590,606 634,618 630,646 C626,672 584,674 548,656Z','url(#cream)',[('M560,650 Q600,662 632,644 V690 H550Z',CD,.7)],6)
    end()
    # --- legs and boots
    for x,f in((372,1),(500,-1)):
        shape(f'M{x-34},800 H{x+34} L{x+30},915 H{x-30}Z','url(#cream)',[(f'M{x-40},{y} H{x+40} v15 H{x-40}Z','#D9534A',1) for y in(838,868,898)]+[(f'M{x+10},790 H{x+40} V930 H{x+10}Z','#6B3A20',.22)])
    def boot(x,flip):
        group(f'translate({x} 940) scale({flip} 1)')
        shape('M-42,-46 L38,-46 C38,-20 40,2 42,22 C44,42 40,54 30,56 L-84,56 C-104,54 -108,28 -92,10 C-78,-6 -52,-8 -46,-20Z','url(#boot)',[('M-110,30 Q-40,46 50,20 V70 H-110Z','#3E2012',.6),(ell(-66,14,20,9),'#B97A4C',.8),('M-40,-16 Q-24,-8 -8,-14','line',4),('M-46,-2 Q-28,8 -10,2','line',4)])
        line('M-96,44 Q-30,52 40,42',5)
        shape('M-50,-64 Q0,-52 46,-64 L48,-34 Q0,-20 -52,-34Z','#A8693E',[('M-52,-44 Q0,-32 50,-44 V-10 H-60Z','#6B3A20',.45)])
        end()
    boot(366,1); boot(506,-1)
    group(BREATH)
    # --- peel (bread paddle) behind the hand
    group(f'translate(196 604) rotate({-9 + 3.4 * wave(t, .12)})')
    shape('M-13,-300 H13 V300 Q0,312 -13,300Z','url(#wood)',[('M3,-300 H14 V320 H3Z','#7A4520',.45)])
    shape('M-24,-282 C-84,-306 -98,-360 -94,-440 C-92,-482 -66,-500 0,-500 C66,-500 92,-482 94,-440 C98,-360 84,-306 24,-282Z','url(#wood)',[('M40,-510 H110 V-270 H10 C70,-320 72,-420 40,-510Z','#7A4520',.4),('M-70,-440 Q-74,-380 -54,-330 M-46,-474 Q-52,-460 -52,-440 M58,-350 Q50,-320 34,-306','line',3)])
    loaf(0,-398,70,48,-32); end()
    # --- dress
    shape('M352,446 C330,500 336,570 326,622 C300,690 276,752 262,816 C340,858 530,860 612,812 C596,748 566,686 546,620 C538,566 540,500 520,446Z','url(#blue)',[('M500,440 C520,560 540,680 548,870 H650 V440Z',BD,.55),('M262,770 Q430,836 612,768 V880 H250Z',BD,.35),('M300,700 Q286,760 284,820 M574,700 Q584,760 590,812','line',4)])
    line('M268,794 C350,834 524,836 606,790',9,'#F2B63C'); line('M264,816 C340,858 530,860 612,812')
    # --- far sleeve arm + basket
    shape('M544,540 C590,556 628,600 640,650 L592,676 C574,640 548,612 520,598Z','url(#skin)',[('M520,590 C560,610 584,640 596,680 L560,690 L500,600Z',SKD,.6)])
    # --- apron
    shape('M372,470 L500,470 C502,530 512,580 520,612 C552,680 566,730 572,778 C490,808 372,808 304,780 C314,726 332,676 352,612 C362,580 370,530 372,470Z','url(#cream)',[('M476,460 C480,560 510,640 520,810 H600 V460Z',CD,.6),('M300,744 Q430,784 580,742 V820 H290Z',CD,.45),('M352,650 Q344,700 332,740 M520,650 Q530,700 542,740','line',4)])
    line('M322,766 C390,784 480,784 554,764',4,'#C99A55'); line('M386,484 L487,484',4,'#C99A55')
    shape('M342,604 Q436,636 530,604 L536,634 Q436,668 334,634Z','#F0C765',[('M334,628 Q436,658 540,626 V680 H330Z','#C98A2A',.6)],6)
    shape('M374,686 H496 C498,722 490,748 474,756 C450,764 420,764 396,756 C380,748 372,722 374,686Z','#FFF3D6',[('M370,730 Q436,750 500,728 V770 H370Z',CD,.7)],5)
    # wheat on the pocket
    line('M435,748 V704',4,'#C9862A')
    for y,s in((736,1),(720,1),(705,.9)):
        for d in(-1,1): oval(435+d*11*s,y-5,5.5,10,'#EFB23A',2.5,rot=d*38)
    oval(435,694,5.5,10,'#EFB23A',2.5)
    # --- near arm
    shape('M330,540 C300,556 270,580 240,592 L222,560 L214,634 C262,640 316,624 352,596Z','url(#skin)',[('M214,620 C270,622 316,600 352,574 V660 H210Z',SKD,.6)])
    fist(202,600,-6)
    # --- puffed sleeves
    shape('M360,452 C318,446 284,478 282,528 C282,556 296,572 316,580 C340,590 364,584 372,566 C382,530 384,484 360,452Z','url(#cream)',[('M276,540 Q326,580 384,530 V600 H270Z',CD,.75),('M318,480 Q306,504 308,530 M344,474 Q336,500 340,528','line',4)])
    shape('M284,540 C296,566 340,590 372,560 L376,582 C346,612 296,600 280,566Z','url(#blue)',[('M280,566 Q330,600 378,572 V620 H270Z',BD,.6)],6)
    shape('M508,452 C552,444 590,478 592,528 C592,556 576,574 556,580 C532,588 510,582 502,564 C490,530 490,484 508,452Z','url(#cream)',[('M556,450 C574,500 560,560 520,590 H620 V450Z',CD,.75),('M544,478 Q558,504 554,532','line',4)])
    shape('M590,540 C576,568 534,588 502,558 L498,580 C528,610 578,600 594,566Z','url(#blue)',[('M594,556 Q540,598 498,570 V620 H610Z',BD,.6)],6)
    # --- basket on the arm, swinging from the hand
    group(f'rotate({5 * wave(t, .3)} 640 664)')
    line('M584,742 C580,640 706,636 712,738',22); line('M584,742 C580,640 706,636 712,738',11,'#C98A48')
    loaf(612,730,46,34,-58,2); loaf(690,728,48,34,50,2); loaf(652,728,50,38,-8)
    shape('M560,748 Q650,776 738,746 C738,806 722,852 700,864 C666,876 628,876 598,866 C574,852 560,806 560,748Z','url(#wick)',[('M690,740 H750 V890 H660 C694,850 700,800 690,740Z','#6B3A17',.45)]+[(f'M556,{y} Q650,{y+28} 742,{y-2}','line',3.5) for y in(782,808,834)]+[(f'M{x},{758} Q{x+(650-x)*.12},812 {x+(650-x)*.2},872','line',3.5) for x in(588,618,650,682,712)])
    shape('M552,742 Q650,772 746,740 L746,762 Q650,796 552,764Z','url(#wood)',[('M552,758 Q650,788 746,756 V800 H552Z','#7A4520',.5)],6)
    end()
    fist(640,664,14,-1)
    # --- neck, neckerchief
    shape('M392,430 H474 V476 Q432,498 392,476Z','url(#skin)',[('M380,430 H490 V466 Q430,478 380,452Z',SKD,.8)],6)
    shape('M360,452 C390,482 474,484 512,450 L520,474 C500,498 470,508 446,510 L434,536 L418,508 C392,504 366,494 352,474Z','#E2574C',[('M352,480 Q434,520 520,474 V540 H350Z','#A8322E',.6)],6)
    # --- hair swept back behind the ears and jaw, then the plaits; the face is drawn over their tops
    group(f'rotate({tilt} 430 440)')
    shape('M306,250 C270,300 266,376 280,424 C288,448 316,462 346,452 L372,420 L340,250Z','url(#hair)',[('M340,300 Q300,390 350,470 H380 V300Z',HD,.65),('M288,330 Q282,380 294,428','line',4)])
    shape('M548,220 C584,276 604,372 592,420 C584,446 556,460 524,450 L496,420 L520,250Z','url(#hair)',[('M530,300 Q566,390 520,470 H480 V300Z',HD,.65),('M586,376 Q586,404 576,432','line',4)])
    end()
    swing=2.6*wave(t,.2)
    group(f'rotate({tilt+swing} 304 440)')
    plait([(304,466),(294,508),(300,549),(296,588)],.88); end(); group(f'rotate({tilt+swing} 564 440)')
    plait([(564,464),(576,506),(570,547),(574,586)],.88); end()
    # --- ear, face
    group(HEAD)
    shape('M548,318 C576,296 606,312 602,346 C598,380 566,394 546,376Z','url(#skin)',[(ell(574,350,14,20),SKD,.8)])
    F='M298,300 C290,352 304,408 352,440 C392,464 458,466 502,444 C548,420 566,362 560,296 C552,220 500,196 430,196 C352,196 304,232 298,300Z'
    shape(F,'url(#skin)',[('M520,240 C536,340 510,430 400,470 H590 V240Z',SKD,.35),('M290,250 H570 V282 Q430,250 290,296Z',SKD,.55),(ell(336,398,30,19),'#F47C5C',.5),(ell(502,396,32,20),'#F47C5C',.5)])
    # eyes
    for x,y,s in((364,342,-1),(470,340,1)):
        if blink:
            line(f'M{x-32},{y+6} Q{x},{y+30} {x+32},{y+6}',8); continue
        shape(ell(x,y,31,38),'#FFFDF6',[(ell(x-4,y-34,40,16),'#C9B7A4',.6),(ell(x+(7 if s<0 else -5),y+5,20,29),'#5C2E14',1),(ell(x+(7 if s<0 else -5),y+17,13,13),'#A85F28',1),(ell(x+(7 if s<0 else -5),y+3,10,16),'#1D0D06',1),(ell(x-1 if s<0 else x-13,y-9,7.5,9),'#FFFFFF',1),(ell(x+15 if s<0 else x+3,y+17,4,4.5),'#FFFFFF',.9)],0)
        line(f'M{x-32},{y+4} C{x-32},{y-50} {x+32},{y-50} {x+32},{y+4}',8)
    line('M333,330 L321,320',6); line('M501,328 L514,318',6)
    shape('M326,290 C340,268 372,264 392,278 C372,278 350,284 332,300Z','#A8430F',[],4); shape('M444,276 C466,260 502,266 514,290 C494,280 468,280 448,290Z','#A8430F',[],4)
    line('M404,386 Q416,398 430,386',5,'#A8552C'); oval(414,377,8,5,'#FFE4C4',o=.8)
    line('M374,410 Q418,440 464,404',6); line('M368,406 L378,412',5); line('M459,408 L469,400',5); line('M408,440 Q420,445 432,439',3.5,'#C9683A')
    for x,y in((334,376),(348,384),(330,390),(482,376),(496,384),(510,374)): oval(x,y,3.4,3,'#C9683A',o=.85)
    # --- fringe
    shape('M294,318 C280,256 300,206 350,190 L520,186 C566,204 584,254 570,322 C562,300 552,284 536,268 C538,282 536,290 530,298 C506,284 474,268 448,238 C452,256 450,266 444,276 C404,272 372,262 350,246 C346,262 336,272 322,282 C308,292 300,302 294,318Z','url(#hair)',[('M280,196 H590 V226 Q430,214 280,236Z',HD,.6),('M356,238 Q392,256 424,260 Q400,238 380,232Z',HL,.8),('M476,238 Q504,262 526,272 Q520,250 500,234Z',HL,.8),('M448,240 Q440,222 442,206 M536,268 Q526,240 504,222 M350,246 Q352,228 362,216','line',4)])
    end()
    # --- hat
    group(HEAD)
    shape('M296,190 C236,196 214,140 246,104 C262,84 284,80 302,84 C312,36 372,10 420,32 C462,2 536,12 556,62 C608,56 644,102 624,146 C612,176 586,190 556,186Z','url(#hat)',[('M230,150 C300,190 520,190 630,120 V230 H220Z','#DDC59C',.6),('M560,60 C590,110 570,160 540,190 H660 V60Z','#DDC59C',.4),('M302,84 Q296,112 312,134 M420,32 Q404,58 412,92 M556,62 Q556,92 536,114 M360,150 V190 M430,140 V190 M500,146 V190','line',4.5)])
    shape('M290,176 Q430,140 566,172 L570,226 Q430,192 292,232Z','url(#cream)',[('M290,212 Q430,174 570,206 V240 H290Z',CD,.7)])
    line('M302,190 Q430,156 556,184',4,'#C99A55')
    end()
    end()


def drawing(frame):
    global n
    out.clear(); defs.clear(); n = 0
    defs.append('<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.6"/></filter>')
    gradients()
    baker(frame / FRAMES, frame in BLINKS)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{BOX}" width="{W * 2}" height="{H * 2}"><defs>{"".join(defs)}</defs>{"".join(out)}</svg>'


SHOOT = """
const { chromium } = require('playwright'), fs = require('fs'), dir = process.argv[1];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: %d, height: %d } });
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.svg'))) {
    await page.setContent('<style>body{margin:0;background:transparent}svg{display:block}</style>' + fs.readFileSync(dir + '/' + f, 'utf8'));
    await page.screenshot({ path: dir + '/' + f.replace('.svg', '.png'), omitBackground: true });
  }
  await browser.close();
})();
""" % (W * 2, H * 2)


def main():
    with tempfile.TemporaryDirectory() as tmp:
        where = Path(sys.argv[1] if len(sys.argv) > 1 else tmp)
        for i in range(FRAMES):
            (where / f"{i:02}.svg").write_text(drawing(i))
        env = dict(os.environ)
        env.setdefault("NODE_PATH", subprocess.run(["npm", "root", "-g"], capture_output=True, text=True).stdout.strip())
        subprocess.run(["node", "-e", SHOOT, str(where)], check=True, env=env)
        page = Image.new("RGBA", (W * COLS, H * math.ceil(FRAMES / COLS)))
        for i in range(FRAMES):
            page.paste(Image.open(where / f"{i:02}.png").convert("RGBA").resize((W, H), Image.LANCZOS), (i % COLS * W, i // COLS * H))
        page.save(OUT, quality=88, method=6)
        print(OUT.name, OUT.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
