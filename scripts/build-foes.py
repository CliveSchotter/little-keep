"""Draws the monsters of the later maps once each in 3D, and makes their sheets by moving that one picture about.

  python3 scripts/build-foes.py [name ...]

It needs `pip install bpy pillow numpy`. The sheets have the same rows and cells as those of scripts/build-monsters.py, whose
clay-like parts (`Body`) are used here too. Points are (right in the picture, toward the viewer, up).
"""
import importlib.util
import math
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "assets/game/anim"
FRAME, COLS, FEET, TALL = 256, 8, 478, 356

# How each one moves, how tall it is in its frame, how high it floats, and the middle and size of its face, as shares of the picture.
FOES = {
    "kobold": dict(gait="step", tall=1.0, face=(0.52, 0.27, 0.62)),
    "imp": dict(gait="float", tall=0.86, up=34, face=(0.5, 0.3, 0.52)),
    "slime": dict(gait="hop", tall=0.86, face=(0.44, 0.45, 0.8)),
    "wisp": dict(gait="float", tall=1.0, up=14, face=(0.5, 0.52, 0.66)),
    "hobgoblin": dict(gait="step", tall=1.05, face=(0.5, 0.24, 0.5)),
    "wolf": dict(gait="run", tall=0.86, face=(0.84, 0.24, 0.66)),
    "shaman": dict(gait="step", tall=1.12, face=(0.5, 0.36, 0.5)),
}


def draw(name, path):
    """One picture of 512 px, in a process of its own, because each starts Blender afresh."""
    import bpy  # noqa: F401  before bmesh, which comes with it
    from mathutils import Matrix, Vector

    sys.argv = sys.argv[:1]
    spec = importlib.util.spec_from_file_location("monsters", HERE / "build-monsters.py")
    bm_ = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(bm_)
    art, Body, tip, held = bm_.art, bm_.Body, bm_.tip, bm_.held
    art.C.update(kob="#D9703C",kobd="#A94E26",kobp="#F2B27A",vest="#5A6E94",imp="#C6413F",impd="#8E2A34",wing="#7A3560",slime="#6CCB58",slimed="#3F9A44",slimel="#B4F08A",
     wisp="#8FE6F6",wispl="#E8FDFF",wispd="#5AA8E0",orc="#C7873E",orcd="#96602A",arm="#6A778A",armd="#46515F",shield="#A8362E",wolf="#A9BDD2",wolfd="#6F87A3",wolfl="#EEF5FC",ice="#9BE4FF",iced="#4FA8E0",cloak="#3E5C9A",cloakd="#2A3F70",trl="#7FA8B8",trd="#567C90",horny="#E9DDC0",antl="#8C6A48")
    sc=art.stage(); sc.cycles.samples=32
    def eyes(b,f,y,z,dx,r,iris='eyegold',angry=.4,c='black',brow=None):
        for s in(-1,1):
            b.lump('eyewhite',(s*dx,y,z),(r,r*.6,r),f,line=.01); b.lump(iris,(s*dx*.95+.012,y+r*.45,z-.005),(r*.62,r*.3,r*.66),f,line=0)
            b.lump(c,(s*dx*.9+.018,y+r*.66,z-.005),(r*.26,r*.16,r*.42),f,line=0); b.lump('eyewhite',(s*dx*.9-.005,y+r*.8,z+r*.3),(r*.13,r*.08,r*.14),f,line=0)
            if brow: b.tube(brow,[(s*dx*.25,y+r*.7,z+r*(1.05-angry)),(s*dx*1.1,y+r*.7,z+r*1.15),(s*dx*1.9,y,z+r*(1.1+angry*.3))],[.02,.03,.012],f,line=.01)
    def teeth(b,f,pts):
        for x,y,z,h in pts: b.tube('tooth',[(x,y,z),(x,y+.01,z+h)],[.022,.004],f,line=.006,seg=8)
    b=Body(.02); R=b.root
    if name=='kobold':
        for s in(-1,1):
            b.limb('kob',(s*.13,0,.42),(s*.18,.04*s,.07),(s*.03,.06,0),.09,.06); b.lump('kobd',(s*.2,.12+.04*s,.06),(.09,.17,.06))
        b.tube('kob',[(0,-.12,.42),(-.2,-.35,.3),(-.45,-.45,.2),(-.68,-.4,.28)],[.12,.1,.06,.01])
        b.lathe('kob',[(.3,.2,.18,0),(.45,.26,.23,.02),(.65,.22,.19,.01),(.82,.1,.1,0)]); b.lathe('vest',[(.36,.265,.235,.015),(.5,.27,.24,.02),(.66,.235,.205,.01),(.76,.16,.14,0)])
        b.lump('kobp',(0,.2,.55),(.12,.07,.17))
        h=tip(R,(0,0,.86),.05,0,.1)
        b.lump('kob',(0,.02,1.03),(.27,.25,.23),h); b.tube('kob',[(0,.15,1.0),(0,.36,.95),(0,.5,.93)],[.18,.13,.08],h); b.tube('kobp',[(0,.2,.88),(0,.36,.86),(0,.49,.865)],[.13,.09,.04],h)
        for s in(-1,1): b.lump('black',(s*.04,.56,.97),(.016,.012,.018),h,line=0); b.tube('horny',[(s*.2,-.05,1.12),(s*.34,-.12,1.25),(s*.38,-.14,1.4)],[.06,.045,.005],h)
        eyes(b,h,.2,1.08,.13,.09,brow='kobd'); teeth(b,h,[(-.07,.46,.9,-.06),(.07,.46,.9,-.06)])
        b.lathe('gold',[(1.17,.29,.27,0),(1.25,.27,.25,0),(1.35,.16,.15,0),(1.38,.05,.05,0)],h); b.lathe('gold',[(1.15,.34,.32,.02),(1.18,.34,.32,.02)],h)
        b.tube('white',[(0,.24,1.28),(0,.27,1.4)],[.045,.045],h); b.tube('flame',[(0,.27,1.41),(.01,.27,1.48),(0,.27,1.57)],[.035,.045,.005],h,line=0)
        b.limb('kob',(-.2,.02,.7),(-.34,.25,.62),(-.1,0,-.05),.06,.05); b.lump('kob',(-.34,.25,.62),.07)
        b.limb('kob',(.2,.02,.7),(.42,.2,.72),(.06,0,-.08),.06,.05); a=held(b,(.42,.2,.72),(.35,.1,1))
        b.tube('trunk',[a(-.32),a(0),a(.55)],[.032,.03,.036]); b.tube('steel',[a(.42,-.38),a(.56,-.17),a(.6,0),a(.56,.17),a(.42,.38)],[.006,.05,.062,.05,.006]); b.lump('kob',(.42,.2,.72),.075)
        b.lump('soil',(-.62,.35,.02),(.22,.18,.13)); b.lump('stone',(-.5,.48,.08),(.08,.08,.07)); tall=1.7
    elif name=='imp':
        f=tip(R,(0,0,.9),.15,.08); U=.38
        for s in(-1,1):
            w=[(s*.12,-.12,.85+U),(s*.42,-.2,1.25+U),(s*.85,-.24,1.38+U),(s*1.1,-.22,1.0+U)]
            b.tube('impd',w,[.05,.045,.04,.01],f)
            for q in((.95,.68),(.7,.6),(.42,.62)):
                b.tube('wing',[(s*.42,-.2,1.25+U),(s*(q[0]+.42)/2,-.2,1.02+U),(s*q[0],-.2,q[1]+U)],[.05,.16,.02],f,line=.014)
            b.tube('wing',[(s*.2,-.18,.95+U),(s*.5,-.2,1.05+U),(s*.95,-.22,1.12+U)],[.1,.2,.04],f,line=.014)
            b.limb('imp',(s*.1,0,.5+U),(s*.16,-.1,.2+U),(s*.05,.12,0),.07,.045,.5); b.lump('impd',(s*.16,-.05,.17+U),(.06,.12,.05))
        b.tube('impd',[(0,-.1,.5+U),(.2,-.25,.3+U),(.45,-.2,.32+U),(.55,-.2,.5+U)],[.05,.04,.03,.02]); b.lump('impd',(.56,-.2,.55+U),(.075,.03,.09))
        b.lathe('imp',[(.42+U,.12,.11,0),(.55+U,.2,.18,.01),(.72+U,.18,.15,0),(.82+U,.08,.08,0)],f)
        b.lump('kobp',(0,.13,.6+U),(.1,.07,.13),f,line=0); h=tip(f,(0,0,.85+U),0,-.1)
        b.lump('imp',(0,.02,1.03+U),(.27,.24,.23),h)
        for s in(-1,1):
            b.tube('horny',[(s*.13,.02,1.2+U),(s*.2,.03,1.36+U),(s*.1,.04,1.48+U)],[.055,.04,.005],h); b.tube('imp',[(s*.22,0,1.04+U),(s*.38,-.02,1.12+U),(s*.5,-.04,1.2+U)],[.08,.06,.005],h)
        eyes(b,h,.2,1.06+U,.11,.09,brow='impd'); b.tube('mouth',[(-.13,.22,.95+U),(0,.27,.9+U),(.15,.2,.96+U)],[.01,.03,.01],h,line=.006); teeth(b,h,[(-.06,.27,.93+U,-.05),(.07,.26,.93+U,-.05)])
        for s,q in((-1,(-.36,.25,.68+U)),(1,(.36,.28,.8+U))): b.limb('imp',(s*.16,.02,.74+U),q,(s*.08,0,-.06),.05,.04); b.lump('impd',q,.06)
        b.lump('soil',(.36,.32,.9+U),(.13,.12,.12)); tall=2.15
    elif name=='slime':
        b.lathe('slimed',[(0,.7,.55,0),(.05,.74,.58,0),(.1,.66,.52,0)]); b.lathe('slime',[(.03,.62,.5,0),(.2,.62,.52,.02),(.5,.52,.44,0),(.78,.36,.31,-.02),(.98,.16,.14,-.03),(1.08,.02,.02,-.02)])
        b.lump('slimel',(-.24,.3,.76),(.09,.05,.13),line=0); b.lump('slimel',(-.33,.36,.55),(.04,.03,.05),line=0)
        eyes(b,R,.38,.55,.17,.12,'emerald',.1,brow='slimed'); b.tube('mouth',[(-.17,.5,.33),(0,.55,.28),(.19,.49,.34)],[.012,.05,.012],line=.008); teeth(b,R,[(.06,.56,.27,.06)])
        b.lump('white',(.3,.33,.2),(.08,.05,.03),line=.01); b.tube('leaf',[(.0,-.02,1.05),(.12,0,1.17),(.27,.02,1.18)],[.02,.08,.005],line=.012)
        b.lump('slime',(.92,.25,.13),(.2,.18,.16)); b.lump('eyewhite',(.88,.41,.17),.035,line=.004); b.lump('eyewhite',(.99,.41,.17),.035,line=.004); b.lump('black',(.885,.44,.17),.018,line=0); b.lump('black',(.995,.44,.17),.018,line=0)
        b.lump('slimed',(-.88,.2,.05),(.14,.12,.06)); tall=1.55
    elif name=='wisp':
        b.tube('wispd',[(0,0,.25),(.12,0,.38),(0,0,.6),(0,0,.95),(0,0,1.25),(-.08,0,1.5),(.08,0,1.8)],[.005,.1,.26,.38,.32,.15,.005]); b.tube('wisp',[(0,.12,.42),(0,.14,.65),(0,.16,.95),(0,.14,1.2),(-.05,.1,1.42),(.03,.08,1.6)],[.03,.22,.32,.27,.12,.005],line=0)
        b.lump('wispl',(0,.3,.92),(.22,.17,.24),line=0)
        for s in(-1,1):
            b.tube('wisp',[(s*.33,.05,.9),(s*.5,.12,.98),(s*.6,.16,1.15)],[.09,.075,.03]); b.tube('wispd',[(s*.22,0,1.2),(s*.34,0,1.4),(s*.32,0,1.58)],[.1,.07,.005])
            b.lump('cloakd',(s*.11,.47,.98),(.05,.03,.085),line=0); b.lump('white',(s*.11-.012,.5,1.01),(.016,.01,.022),line=0)
        b.tube('cloakd',[(-.07,.47,.84),(0,.49,.81),(.08,.47,.85)],[.01,.022,.01],line=0)
        for x,z,r in((-.62,.5,.045),(.66,.6,.055),(-.5,1.55,.04),(.5,1.72,.05),(.32,.28,.04)): b.lump('glass',(x,.1,z),r,line=.008)
        tall=2.0
    elif name=='hobgoblin':
        for s in(-1,1):
            b.limb('orcd',(s*.18,0,.55),(s*.24,.06*s,.12),(s*.03,.05,0),.14,.1); b.lump('boot',(s*.26,.1+.06*s,.08),(.13,.21,.09)); b.lump('arm',(s*.23,.13+.04*s,.34),(.1,.06,.12))
        b.lathe('shield',[(.38,.38,.3,0),(.55,.37,.3,.02),(.66,.35,.28,.02)],ragged=.04); b.lathe('arm',[(.58,.36,.29,.02),(.8,.42,.33,.03),(1.02,.4,.3,.01),(1.12,.22,.2,0)]); b.lathe('boot',[(.6,.375,.305,.02),(.68,.38,.31,.02)])
        b.lump('gold',(0,.33,.64),(.08,.03,.07))
        h=tip(R,(0,.02,1.1),.05,0,.12); b.lump('orc',(0,.06,1.28),(.25,.23,.22),h); b.lump('orc',(0,.16,1.18),(.2,.15,.12),h)
        for s in(-1,1): b.tube('orc',[(s*.2,.02,1.28),(s*.36,0,1.34),(s*.46,-.02,1.4)],[.07,.055,.005],h); b.lump('armd',(s*.42,0,1.03),(.19,.2,.15)); b.tube('horny',[(s*.42,0,1.15),(s*.46,0,1.3)],[.05,.004]); b.tube('tooth',[(s*.1,.31,1.14),(s*.11,.34,1.24)],[.03,.005],h,line=.008)
        eyes(b,h,.25,1.31,.1,.07,brow='orcd',angry=.6); b.lump('orcd',(0,.32,1.24),(.06,.05,.05),h)
        b.lathe('armd',[(1.36,.27,.25,.04),(1.46,.25,.23,.03),(1.58,.14,.13,.02),(1.62,.03,.03,.02)],h); b.tube('shield',[(0,.1,1.6),(0,-.05,1.78),(0,-.25,1.72),(0,-.32,1.5)],[.04,.09,.09,.01],h)
        b.limb('orc',(-.4,.05,.95),(-.3,.42,.72),(-.14,0,-.05),.1,.08)
        s_=tip(R,(-.22,.48,.7),0,0,-.1); b.lump('armd',(-.22,.46,.7),(.44,.07,.52),s_); b.lump('shield',(-.22,.5,.7),(.385,.065,.46),s_,line=0); b.tube('gold',[(-.22,.57,1.1),(-.22,.585,.7),(-.22,.57,.3)],[.03,.035,.03],s_,line=0); b.tube('gold',[(-.55,.56,.72),(-.22,.585,.72),(.11,.56,.72)],[.03,.035,.03],s_,line=0); b.lump('gold',(-.22,.59,.71),(.12,.05,.12),s_)
        b.limb('orc',(.42,.02,.98),(.6,.2,.72),(.1,0,-.06),.1,.08); a=held(b,(.6,.2,.72),(.25,.12,1)); b.tube('trunk',[a(-.2),a(.3),a(.55)],[.035,.035,.04]); b.lump('armd',a(.62),(.15,.15,.17))
        for k in range(6): 
            q=k/6*math.tau; p=Vector(a(.62)); b.tube('steel',[tuple(p),tuple(p+Vector((.25*math.cos(q),.08,.25*math.sin(q))))],[.05,.004],line=.01)
        b.lump('orc',(.6,.2,.72),.1); tall=2.05
    elif name=='wolf':
        R=b.root=Matrix.Rotation(1.15,4,'Z')
        for s in(-1,1):
            for y,k in((.42,.1*s),(-.45,-.12*s)):
                b.limb('wolfd' if s<0 else 'wolf',(s*.17,y,.6),(s*.19,y+k,.08),(0,-.08 if y<0 else .03,0),.12,.06); b.lump('wolfl',(s*.19,y+k+.07,.06),(.085,.13,.06))
        b.tube('wolf',[(0,-.62,.72),(0,-.4,.75),(0,0,.74),(0,.4,.82),(0,.62,.98)],[.14,.24,.25,.3,.2]); b.lump('wolfl',(0,.5,.7),(.2,.2,.24))
        for i in range(9): b.tube('wolfl' if i%2 else 'wolfd',[(.0,.55-i*.12,.98-.02*i),(0,.45-i*.12,1.2-.03*i)],[.1,.006],line=.014)
        b.tube('wolfd',[(0,-.62,.76),(0,-.85,.9),(0,-1.1,.9),(0,-1.25,1.05)],[.1,.15,.14,.01]); h=tip(R,(0,.6,1.0),.12,0,-.55)
        b.lump('wolf',(0,.72,1.15),(.23,.23,.21),h); b.tube('wolf',[(0,.8,1.12),(0,1.02,1.05),(0,1.16,1.03)],[.16,.11,.07],h); b.tube('wolfl',[(0,.8,1.02),(0,1.0,.97),(0,1.12,.975)],[.13,.075,.04],h); b.lump('black',(0,1.22,1.06),(.05,.04,.04),h,line=0)
        for s in(-1,1): b.tube('wolfd',[(s*.13,.66,1.28),(s*.17,.64,1.42),(s*.19,.62,1.55)],[.09,.06,.005],h); b.lump('wolfl',(s*.2,.68,1.05),(.09,.12,.12),h)
        eyes(b,h,.88,1.19,.105,.06,'iced',.6,brow='wolfd'); teeth(b,h,[(-.06,1.1,.98,-.07),(.06,1.1,.98,-.07)])
        for x,y,z in((.0,.1,1.12),(0,-.2,1.05)): b.tube('ice',[(x,y,z-.15),(x,y-.06,z+.16)],[.07,.005],line=.012)
        tall=1.75
    elif name=='shaman':
        for s in(-1,1): b.lump('trd',(s*.17,.2,.07),(.14,.2,.08))
        b.lathe('cloak',[(.06,.5,.42,0),(.35,.44,.38,0),(.75,.37,.31,.0),(1.05,.3,.24,0),(1.2,.14,.13,0)],ragged=.05); b.lathe('cloakd',[(.62,.405,.345,0),(.7,.395,.335,0)])
        b.tube('trl',[(0,.24,1.05),(0,.33,.8),(0,.38,.45),(0,.4,.2)],[.05,.05,.05,.05],line=0) if 0 else None
        for i in range(12):
            a=i/12*math.tau; b.lump('wolfl',(.29*math.cos(a),.24*math.sin(a),1.1),(.12,.11,.1))
        h=tip(R,(0,0,1.15),.08,0,.1); b.lump('trl',(0,.05,1.38),(.27,.25,.24),h); b.lump('trl',(0,.3,1.32),(.09,.1,.08),h)
        for s in(-1,1):
            b.tube('trl',[(s*.22,.02,1.36),(s*.4,0,1.38),(s*.5,-.02,1.46)],[.08,.06,.005],h)
            b.tube('antl',[(s*.12,0,1.58),(s*.3,0,1.8),(s*.32,0,2.05)],[.045,.04,.01],h); b.tube('antl',[(s*.27,0,1.75),(s*.45,.02,1.82),(s*.5,.02,1.95)],[.032,.028,.006],h); b.tube('tooth',[(s*.12,.25,1.2),(s*.13,.28,1.3)],[.03,.005],h,line=.008)
        eyes(b,h,.24,1.44,.11,.075,'iced',.4,brow='trd')
        b.lathe('cloak',[(1.5,.27,.25,.0),(1.6,.23,.21,-.01),(1.68,.1,.1,-.01)],h); b.lathe('gold',[(1.49,.285,.265,0),(1.54,.28,.26,0)],h); b.lump('ice',(0,.27,1.54),(.06,.04,.08),h)
        for k,(x,l) in enumerate(((-.1,.3),(0,.45),(.1,.3))): b.tube('wolfl',[(x,.24,1.2),(x*1.1,.32,1.2-l*.5),(x*.8,.33,1.2-l)],[.07,.075,.006],h)
        b.limb('cloak',(-.28,.05,1.0),(-.5,.32,1.02),(-.08,0,-.1),.11,.12); b.lump('trl',(-.52,.36,1.05),.08)
        for k in range(6):
            a=k/6*math.pi; b.tube('ice',[(-.53,.38,1.25),(-.53+.16*math.cos(a),.38,1.25+.16*math.sin(a))],[.025,.012],line=0); b.tube('ice',[(-.53,.38,1.25),(-.53-.16*math.cos(a),.38,1.25-.16*math.sin(a))],[.025,.012],line=0)
        b.limb('cloak',(.28,.03,1.0),(.52,.22,.95),(.06,0,-.1),.11,.12); a=held(b,(.52,.24,.95),(.06,.05,1)); b.tube('antl',[a(-.93),a(0),a(.72)],[.035,.035,.045]); b.lump('trl',(.52,.24,.95),.085)
        for x,l in((-.13,.28),(0,.5),(.13,.3)): b.tube('ice',[a(.68,x*.5),a(.78,x),a(.7+l,x*1.7)],[.05,.075,.004])
        tall=2.4
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.rotation_euler = bm_.VIEW.to_track_quat("Z", "Y").to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    # A little small and high, so nothing is cut off. `sheet` crops it.
    unit = tall * 1.15 / TALL
    cam.data.ortho_scale = 512 * unit
    cam.location = cam.rotation_euler.to_matrix() @ Vector((0, (FEET - 256 - 60) * unit, 8))
    sc.render.resolution_x = sc.render.resolution_y = 512
    art.snap(sc, Path(path))


def move(gait, action, k):
    """Of one frame: steps right and up in px of a 512 frame, a turn in degrees, and how wide and tall."""
    s = math.sin(k * math.tau)
    if action == "attack":
        # Leans back, then throws itself at the wall. The blow lands on the fifth of six frames.
        t = (0, -0.5, -1, 0.2, 1, 0.5)[round(k * 6)]
        return 26 * max(0, t), 8 * abs(t), 13 * t, 1 + 0.05 * t, 1 - 0.05 * t
    slow = action == "idle"
    if gait == "float":
        return 0, (7 if slow else 11) * s, (1 if slow else 6) + 2 * s, 1 - 0.02 * s, 1 + 0.03 * s
    if slow:
        return 0, 0, 0, 1 - 0.015 * s, 1 + 0.025 * s
    if gait == "hop":
        return 0, 34 * max(0, s), 3 * s, 1 - 0.13 * s, 1 + 0.15 * s
    if gait == "run":
        return 6 * s, 16 * abs(s), -8 * math.cos(k * math.tau), 1 + 0.06 * s, 1 - 0.05 * s
    return 0, 12 * abs(s), 5 * s, 1, 1 + 0.02 * math.cos(2 * k * math.tau)


def sheet(name, picture):
    from PIL import Image

    who = FOES[name]
    one = picture.crop(picture.getbbox())
    size = TALL * who["tall"] * 1.05
    one = one.resize((round(one.width * size / one.height), round(size)), Image.LANCZOS)
    if one.width > 440:
        one = one.resize((440, round(one.height * 440 / one.width)), Image.LANCZOS)
    page = Image.new("RGBA", (FRAME * COLS, FRAME * 4))
    for row, (action, count) in enumerate((("idle", 6), ("walk", 8), ("chop", 0), ("attack", 6))):
        for col in range(count):
            dx, up, turn, wide, high = move(who["gait"], action, col / count)
            w, h = round(one.width * wide), round(one.height * high)
            cell = Image.new("RGBA", (1024, 1024))
            foot = 512 + FEET - 256 - who.get("up", 0) - round(up)
            cell.paste(one.resize((w, h), Image.LANCZOS), (512 - w // 2 + round(dx), foot - h))
            cell = cell.rotate(-turn, Image.BICUBIC, center=(512 + dx, foot))
            # A lunge must not run out of the frame.
            left, _, right, _ = cell.getbbox()
            x = 256 + max(0, right - 766) - max(0, 258 - left)
            page.paste(cell.crop((x, 256, x + 512, 768)).resize((FRAME, FRAME), Image.LANCZOS), (col * FRAME, row * FRAME))
    page.save(OUT / f"{name}.webp", quality=88, method=6)
    x, y, part = who["face"]
    side = part * one.height
    left, top = x * one.width - side / 2, y * one.height - side / 2
    one.crop((round(left), round(top), round(left + side), round(top + side))).resize((128, 128), Image.LANCZOS).save(OUT / f"{name}-face.webp", quality=88)


def main():
    from PIL import Image

    if sys.argv[1:2] == ["--draw"]:
        return draw(*sys.argv[2:4])
    with tempfile.TemporaryDirectory() as tmp:
        for name in sys.argv[1:] or FOES:
            path = Path(tmp) / f"{name}.png"
            subprocess.run([sys.executable, __file__, "--draw", name, str(path)], check=True)
            sheet(name, Image.open(path).convert("RGBA"))
            print(name, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
