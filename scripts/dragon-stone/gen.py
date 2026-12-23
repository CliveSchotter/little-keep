"""Step 1 of the dragon stone of map 4: its height, colour and light as pictures of numbers.

Run in an empty folder: python3 gen.py. Writes maps.npz there, and prev-*.png to look at.
Needs numpy, scipy and Pillow. The letters are Cinzel Black (Open Font License), beside this file.
"""
import os
import numpy as np, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
W,H,SS=800,1040,3
rng=np.random.default_rng(11)
def noise(scale,seed,oct=1):
    r=np.random.default_rng(seed);out=np.zeros((H,W));amp=1;tot=0
    for o in range(oct):
        s=max(2,scale/2**o);g=r.normal(size=(int(H/s)+3,int(W/s)+3))
        z=nd.zoom(g,(H/(g.shape[0]-2),W/(g.shape[1]-2)),order=3)[:H,:W];out+=z*amp;tot+=amp;amp*=.5
    return out/tot
def chaikin(p,n=2):
    p=np.array(p,float)
    for _ in range(n):
        q=np.roll(p,-1,0);p=np.stack([.75*p+.25*q,.25*p+.75*q],1).reshape(-1,2)
    return p
def mask(polys,blur=0):
    im=Image.new('L',(W*SS,H*SS),0);d=ImageDraw.Draw(im)
    for p in polys:d.polygon([(x*SS,y*SS) for x,y in p],fill=255)
    im=im.resize((W,H),Image.LANCZOS)
    a=np.asarray(im,float)/255
    return nd.gaussian_filter(a,blur) if blur else a
def lines(segs,w):
    im=Image.new('L',(W*SS,H*SS),0);d=ImageDraw.Draw(im)
    for p in segs:d.line([(x*SS,y*SS) for x,y in p],fill=255,width=int(w*SS),joint='curve')
    return np.asarray(im.resize((W,H),Image.LANCZOS),float)/255
# ---- silhouette: a standing stone, wider at the foot, a chipped shoulder
sil=[(90,1040),(70,800),(62,560),(78,330),(120,170),(215,70),(330,22),(470,16),(560,44),(600,96),(668,118),(725,250),(742,470),(738,760),(722,1040)]
silp=chaikin(sil,3);silp[:,0]+=np.sin(silp[:,1]/37)*5+np.sin(silp[:,1]/13)*2
S=mask([silp])>.5
S[-1,:]=S[-2,:]
d=nd.distance_transform_edt(np.pad(S,((0,60),(0,0)),mode='edge'))[:H]
# ---- dragon ring
C=np.array([402,375.]);R=200
def body(t):  # t 0 (neck) .. 1 (tail tip): angle and radius
    a=math.radians(112-t*322); r=R*(1-.0*t)-max(0,t-.72)**1.6*R*2.6
    return C+np.array([math.cos(a),-math.sin(a)])*r
def width(t): return 46*(1-t)**.75*(1+.25*math.sin(min(t,.3)/.3*math.pi))+3
ts=np.linspace(0,1,160);L=[];Rr=[];spikes=[];belly=[]
for i,t in enumerate(ts):
    p=body(t);q=body(t+.004);tan=(q-p)/np.linalg.norm(q-p);nrm=np.array([tan[1],-tan[0]]);w=width(t)
    if np.dot(nrm,p-C)<0:nrm=-nrm
    L.append(p+nrm*w);Rr.append(p-nrm*w)
    if i%7==3 and .03<t<.93:
        s=w*.95+6;spikes.append([p+nrm*(w-3)-tan*s*.42,p+nrm*(w+s)-tan*s*.75,p+nrm*(w-3)+tan*s*.42])
    if i%4==0 and .05<t<.9: belly.append([p-nrm*w*.92,p-nrm*w*.2+tan*w*.35])
bodyp=np.array(L+Rr[::-1])
p0=body(0);tan0=body(.004)-p0;tan0=-tan0/np.linalg.norm(tan0);n0=np.array([tan0[1],-tan0[0]]);
if np.dot(n0,p0-C)<0:n0=-n0
HL=215
def hd(pts,n=2,o=(0,0)):return chaikin([p0+tan0*((x+o[0])*HL-18)+n0*(y+o[1])*HL for x,y in pts],n)
upper=hd([(-.05,.23),(.2,.3),(.42,.3),(.55,.22),(.8,.17),(.93,.2),(1.04,.14),(1.07,.05),(.98,.0),(.8,.0),(.6,-.03),(.42,-.04),(.2,-.1),(-.05,-.22)])
lower=hd([(-.05,-.05),(.3,-.1),(.5,-.13),(.75,-.14),(.95,-.12),(1.0,-.17),(.9,-.24),(.65,-.3),(.35,-.3),(.1,-.27),(-.05,-.22)])
horn1=hd([(.34,.27),(.1,.47),(-.32,.6),(-.02,.38),(.12,.24)],1)
horn2=hd([(.14,.25),(-.12,.36),(-.42,.36),(-.14,.24),(.0,.15)],1)
frill=[hd([(-.02+k*.0,-.2),(-.2,-.34-k*.02),(.1,-.25)],1,(.12*k,0)) for k in range(0)]
teeth=[hd([(x,.0),(x+.03,-.065),(x+.06,.0)],0) for x in (.62,.74,.86,.95)]+[hd([(x,-.13),(x+.03,-.07),(x+.06,-.13)],0) for x in (.68,.8,.9)]
eye=hd([(.44,.2),(.54,.185),(.63,.13),(.52,.12)],1)
nost=hd([(.93,.14),(.98,.13),(.99,.1),(.94,.1)],1)
# wing, raised behind the shoulder
wa=body(.16);wing=chaikin([wa+np.array(v) for v in [(10,20),(-60,-70),(-150,-150),(-200,-235),(-150,-205),(-128,-150),(-96,-196),(-74,-126),(-34,-160),(-28,-86),(18,-30)]],1)
ribs=[[wa+np.array((0,0)),wa+np.array(v)] for v in [(-196,-230),(-96,-192),(-34,-156)]]
drag=np.clip(mask([bodyp,upper,lower,horn1,horn2,*spikes,*teeth])+0,0,1)
wingm=mask([wing])*0
# ---- flame in the middle
def flame(s,off=(0,0)):
    pts=[(0,-1.25),(.2,-.78),(.5,-.38),(.62,.12),(.47,.55),(.16,.8),(-.2,.8),(-.52,.52),(-.62,.1),(-.44,-.22),(-.3,-.56),(-.36,-.86),(-.12,-.6)]
    return chaikin([C+np.array([x*s+off[0],y*s+off[1]+22]) for x,y in pts],3)
fl=mask([flame(78)]);fl_in=mask([flame(40,(2,26))])
flame_cut=np.clip(fl-fl_in,0,1)
# ---- letters
font=ImageFont.truetype(os.path.join(os.path.dirname(os.path.abspath(__file__)),'cinzel-latin-900-normal.woff'),76*SS)
im=Image.new('L',(W*SS,H*SS),0);dr=ImageDraw.Draw(im);txt='DRAGONHOLD';tw=dr.textlength(txt,font=font);sp=(540*SS-tw)/9
x=(402-270)*SS
for ch in txt:
    dr.text((x,742*SS),ch,font=font,fill=255,anchor='ls');x+=dr.textlength(ch,font=font)+sp
dia=[[(402+s*dx,790),(402+s*dx+9,799),(402+s*dx,808),(402+s*dx-9,799)] for s in (-1,1) for dx in (0,)]
for p in dia[:1]: dr.polygon([(a*SS,b*SS) for a,b in p],fill=255)
dr.line([(150*SS,799*SS),(372*SS,799*SS)],fill=255,width=4*SS);dr.line([(432*SS,799*SS),(654*SS,799*SS)],fill=255,width=4*SS)
let=nd.grey_dilation(np.asarray(im.resize((W,H),Image.LANCZOS),float)/255,size=3)
# ---- cracks
def crack(x,y,a,n,seed):
    r=np.random.default_rng(seed);p=[(x,y)]
    for i in range(n):a+=r.normal()*.5;x+=math.cos(a)*16;y+=math.sin(a)*16;p.append((x,y))
    return p
cr=np.clip(lines([crack(735,300,2.7,9,1),crack(640,400,2.2,4,5)],2.5)+lines([crack(75,620,-.2,7,2),crack(300,1035,-1.3,6,3),crack(560,30,1.9,5,8)],2),0,1)
cr*=(1-(drag>.3))*(1-(let>.3))
# ---- height (in metres; the stone is 2 m wide)
Rd=85;prof=np.sqrt(1-(1-np.clip(d/Rd,0,1))**2)
h=.46*prof+noise(240,1,2)*.035*prof+noise(60,2,2)*.012
chip=np.clip(noise(46,3,2)-.55,0,None)*np.clip(1-d/70,0,1);h-=chip*.15
groove=np.exp(-((d-50)/6)**2);h-=groove*.03
din=nd.distance_transform_edt(drag>.5);dome=np.clip(din/16,0,1)**.55
h+=.085*dome+ .03*nd.gaussian_filter((drag>.5)*1.,1.5)
win=nd.distance_transform_edt(wingm>.5);h+=.04*np.clip(win/9,0,1)**.6
detail=np.clip(lines(belly,3)+lines(ribs,4)*(wingm>.4)+mask([eye,nost])+lines([[tuple(hd([(.42,-.04)],0)[0]),tuple(hd([(.8,.0)],0)[0])]],3),0,1)
h-=nd.gaussian_filter(detail,1)*.035
for m,dep,sl in ((let,.085,7),(flame_cut,.075,9)):
    dt=nd.distance_transform_edt(m>.5);h-=dep*np.clip(dt/sl,0,1)**.8
h-=nd.gaussian_filter(cr,.8)*.04
h+=noise(9,4,3)*.006+np.clip(-noise(5,6)-1.6,0,None)*-.02
# ---- colour
def hexc(s):return np.array([int(s[i:i+2],16) for i in (1,3,5)],float)/255
def mix(a,b,t):return a*(1-t[...,None])+b*t[...,None]
big=nd.gaussian_filter(h,14)-h;cav=np.clip(big/.03,0,1);edge=np.clip(-big/.03,0,1)
base=mix(np.ones((H,W,3))*hexc('#8F9BAB'),hexc('#B5BECB'),np.clip(noise(120,7,3)*.9+.5,0,1))
base=mix(base,hexc('#7C8797'),np.clip(noise(30,8,2)*1.2,0,1)*.6)
streak=np.clip(nd.gaussian_filter1d(noise(14,9),60,axis=0)*3-.25,0,1);base=mix(base,hexc('#6E7A88'),streak*.5)
lich=np.clip(noise(26,10,2)*2.2-1.5,0,1);base=mix(base,hexc('#B9C2A0'),lich*.5)
wear=np.clip(noise(34,12,2)*1.6+.75,0,1)*(drag>.5)*np.clip(din/5,0,1)
base=mix(base,hexc('#E9B43A'),wear*.92);base=mix(base,hexc('#F7D56A'),wear*np.clip(noise(12,13)*.8,0,1)*.6)
base=mix(base,hexc('#C9A455'),(wingm>.5)*np.clip(noise(40,14,2)+.6,0,1)*.55)
base=mix(base,hexc('#4E4A52'),cav*.75);base=mix(base,hexc('#D3DAE4'),edge*.28)
cut=np.clip(let+flame_cut+mask([eye]),0,1)
base=mix(base,hexc('#3B2C2A'),nd.gaussian_filter(cut,1.2)*.85)
emit=np.zeros((H,W,3));emit+=let[...,None]*hexc('#FFC046');emit=mix(emit,hexc('#FF8A1E'),flame_cut);emit=mix(emit,hexc('#FFD86A'),mask([eye]))
emit*=cut[...,None]
def mossy(amount,seed):
    y=np.linspace(0,1,H)[:,None];top=np.clip(1-d/170,0,1)*(1-y)**.6;foot=np.clip((y-.8)/.2,0,1)
    f=noise(70,seed,3)*1.3+noise(18,seed+1,2)*.35
    if amount=='full': m=f*.6+.55-.2*(drag>.5)+top*.5+foot*.6
    else: m=f*.45-1.15+top*1.7+foot*1.5-(let>.2)*3-(drag>.5)*.6-(nd.gaussian_filter(let,25)>.05)*.6
    m=np.clip(nd.gaussian_filter(m,3)*5,0,1)*S*(amount!='none')
    return m
out={}
for name,am in (('moss','full'),('clean','some'),('bare','none')):
    m=mossy(am,21);hh=h+m*(.05+.03*noise(10,30,2)+.012*noise(3,31))*(.25+.75*prof)
    col=mix(base,hexc('#5C9A3A'),m);g=np.clip(noise(16,32,2)+.5,0,1)
    col=mix(col,hexc('#86BE50'),m*g*.8);col=mix(col,hexc('#3F7A2E'),m*np.clip(noise(9,33)*.9,0,1)*.7);col=mix(col,hexc('#C9E08A'),m*np.clip(noise(3,34)-1.5,0,1))
    col=mix(col,hexc('#35602A'),np.clip(nd.gaussian_filter(m,4)-m,0,1)*1.5*(m>0.05))
    out[name]=(hh,col,emit*(1-m[...,None]))
    Image.fromarray((np.clip(col*(0.55+0.45*np.clip((nd.sobel(hh,0)*-60)+.75,0,1.6))[...,None],0,1)*255*S[...,None]).astype(np.uint8)).save(f'prev-{name}.png')
np.savez('maps.npz',S=S,**{f'{k}_{n}':v for k,(a,b,c) in out.items() for n,v in zip('hce',(a,b,c))})
