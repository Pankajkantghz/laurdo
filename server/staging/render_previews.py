"""Render original Laurdo exercise diagrams as looping GIFs."""
from math import cos, sin, pi, hypot, sqrt
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).parent / "preview-media"
OUT.mkdir(exist_ok=True)
INK = "#e2e7e6"
ORANGE = "#ff661b"
STEEL = "#728487"


def draw(kind, phase):
    im = Image.new("RGB", (384, 288), "#141717")
    d = ImageDraw.Draw(im)
    t = (1 - cos(2*pi*phase))/2

    def line(a, b, color=INK, width=5):
        d.line((a,b), fill=color, width=width)

    def dot(p, r, color=INK):
        x,y=p
        d.ellipse((x-r,y-r,x+r,y+r), fill=color)

    def arm(s,w,length=48,sign=1):
        dx,dy=w[0]-s[0],w[1]-s[1]
        dist=hypot(dx,dy) or 1
        bend=sqrt(max(0,length**2-(dist/2)**2))*sign
        e=((s[0]+w[0])/2-dy/dist*bend,(s[1]+w[1])/2+dx/dist*bend)
        line(s,e,width=12);line(e,w,width=9);dot(e,5);dot(w,6)

    def body(h,s,head):
        line(h,s,ORANGE,23);dot(head,16)
    
    def stack(x,y,hand,initial):
        line((x,48),(x,250),STEEL,8)
        line((x-16,114),(x-16,241),STEEL,2)
        line((x+16,114),(x+16,241),STEEL,2)
        # A fixed pulley pays out the exact increase in exposed cable length.
        rise=hypot(hand[0]-x,hand[1]-y)-hypot(initial[0]-x,initial[1]-y)
        for i in range(7):
            yy=232-i*5
            d.rectangle((x-14,yy,x+14,yy+4),fill="#414c4e")
        for i in range(3):
            yy=197-i*5-rise
            d.rectangle((x-14,yy,x+14,yy+4),fill=ORANGE)
        line((x,y),hand,"#d1e1e2",2);dot((x,y),5,STEEL)
    
    line((23,250),(361,250),"#394344",2)
    if kind in ("iron-cross","incline-cable-press","alternating-cable-fly"):
        press=kind=="incline-cable-press"
        s1,s2=(173,115),(211,115)
        if press:
            line((197,139),(214,206),STEEL,13)
            line((167,197),(224,197),STEEL,12)
            line((196,202),(196,248),STEEL,8)
        body((192,185),(192,115),(192,84))
        for sign,s,x in [(-1,s1,38),(1,s2,346)]:
            k=(192+sign*36,210)
            line((192,185),k,width=13);line(k,(192+sign*43,245),width=10)
            if press:
                rest=(192+sign*47,147)
                w=(rest[0]-sign*22*t,rest[1]-68*t)
                anchor=205
            elif kind=="iron-cross":
                a=t*pi/2
                rest=(s[0]+sign*82,115)
                w=(s[0]+sign*82*cos(a),115+82*sin(a))
                anchor=55
            else:
                v=max(0,sin(2*pi*phase)*sign)**2
                rest=(192+sign*80,118)
                w=(192+sign*(8+72*v),118+14*(1-v))
                anchor=62
            stack(x,anchor,w,rest)
            if kind=="iron-cross":
                e=((s[0]+w[0])/2,(s[1]+w[1])/2+4)
                line(s,e,width=12);line(e,w,width=9);dot(w,6)
            else:
                arm(s,w,40 if press else 42,sign)
    elif kind in ("cable-lateral-raise","seated-cable-row","cable-hip-adduction",
                  "cable-curl","cable-pushdown","cable-wrist-curl","cable-crunch"):
        setups={
            # Hip, shoulder, head, knee, foot, pulley, near hand, far hand, arm length.
            "cable-lateral-raise": ((185,160),(185,96),(185,70),(184,201),(181,247),233,(201,169),(247,106),39),
            "seated-cable-row": ((225,188),(219,113),(214,88),(155,180),(112,224),170,(129,158),(203,163),52),
            "cable-hip-adduction": ((182,154),(179,94),(177,69),(188,198),(194,248),231,(165,243),(212,239),42),
            "cable-curl": ((203,160),(190,96),(182,72),(202,200),(200,247),233,(185,170),(152,105),40),
            "cable-pushdown": ((205,158),(190,93),(183,68),(205,198),(204,245),48,(132,108),(174,164),43),
            "cable-wrist-curl": ((228,168),(191,103),(176,81),(172,166),(179,245),233,(119,177),(121,157),43),
            "cable-crunch": ((215,185),(193,111),(174,95),(161,237),(228,245),48,(153,108),(126,162),40),
        }
        h,s,head,k,f,anchor,rest,end,length=setups[kind]
        w=tuple(a+(b-a)*t for a,b in zip(rest,end))
        if kind=="cable-crunch":
            s=(s[0]-33*t,s[1]+39*t)
            head=(head[0]-24*t,head[1]+52*t)
        if kind in ("seated-cable-row","cable-wrist-curl"):
            line((172,h[1]+9),(251,h[1]+9),STEEL,10)
            line((231,h[1]+9),(231,248),STEEL,7)
        if kind=="cable-wrist-curl":
            line((152,165),(184,165),STEEL,10)
        stack(68,anchor,w,rest)
        line(h,k,width=14);line(k,f,width=11)
        body(h,s,head)
        if kind=="cable-hip-adduction":
            line(h,((h[0]+w[0])/2,198),width=13)
            line(((h[0]+w[0])/2,198),w,width=11);dot(w,7,ORANGE)
            arm(s,(86,112),51)
        elif kind in ("cable-curl","cable-pushdown"):
            e=(177,131)
            line(s,e,width=12);line(e,w,width=9);dot(w,6)
        elif kind=="cable-wrist-curl":
            e=(165,163);wrist=(132,167)
            line(s,e,width=12);line(e,wrist,width=9)
            line(wrist,w,width=6);dot(w,5)
        else:
            arm(s,w,length)
    elif kind == "wall-calf-stretch":
        line((300,53),(300,249),STEEL,8)
        v=min(1,t*1.6)
        h=(192+22*v,159);s=(222+23*v,101)
        line(h,(233+12*v,202),width=15);line((233+12*v,202),(257,247),width=12)
        line(h,(165,201),width=15);line((165,201),(138,246),width=12)
        line((138,246),(164,246),width=9);line((257,247),(277,247),width=9)
        body(h,s,(s[0]+11,79))
        arm(s,(296,110),40)
    elif kind == "clean-and-jerk":
        # Floor, pull, front-rack catch, stand, dip, drive, recover and lower.
        stages=[
            ((156,171),(203,137),(214,223),(206,200),(164,246)),
            ((170,152),(189,95),(192,154),(192,201),(165,246)),
            ((157,176),(178,119),(205,119),(207,200),(170,246)),
            ((171,151),(178,96),(202,97),(184,198),(172,246)),
            ((170,168),(178,113),(202,114),(196,205),(172,246)),
            ((173,150),(178,97),(180,42),(226,194),(246,246)),
            ((173,149),(178,96),(180,37),(177,199),(172,246)),
            ((173,152),(178,99),(202,100),(177,200),(172,246)),
            ((167,159),(192,112),(200,169),(183,202),(169,246)),
        ]
        pos=phase*len(stages);i=int(pos);u=(1-cos(pi*(pos-i)))/2
        h,s,w,k,f=[tuple(a+(b-a)*u for a,b in zip(p,q)) for p,q in zip(stages[i],stages[(i+1)%len(stages)])]
        split=max(0,1-abs(pos-5))
        line(h,(h[0]-16-25*split,198),STEEL,12)
        line((h[0]-16-25*split,198),(h[0]-50*split,247),STEEL,10)
        line(h,k,width=14);line(k,f,width=11)
        body(h,s,(s[0]+9,s[1]-22))
        arm(s,w,45,-1)
        line((w[0]-70,w[1]),(w[0]+70,w[1]),STEEL,5)
        for x in (w[0]-62,w[0]+62):
            d.ellipse((x-9,w[1]-23,x+9,w[1]+23),fill=ORANGE)
    elif kind == "glute-kickback":
        h,s=(204,155),(171,107)
        ankle=(226+80*t,243-55*t)
        stack(68,233,ankle,(226,243))
        body(h,s,(155,88))
        arm(s,(91,116),47)
        line(h,(198,199),width=14);line((198,199),(196,247),width=11)
        mid=((h[0]+ankle[0])/2,(h[1]+ankle[1])/2-3)
        line(h,mid,width=14);line(mid,ankle,width=11)
        line(ankle,(ankle[0]+13,ankle[1]),width=8)
        dot(ankle,7,ORANGE)
    elif kind == "decline-smith":
        h,s=(215,159),(130,193)
        line((79,210),(255,144),STEEL,13)
        line((101,201),(101,250),STEEL,7)
        line((224,157),(224,250),STEEL,7)
        line((97,45),(97,249),STEEL,6)
        line((168,45),(168,249),STEEL,6)
        line((97,45),(168,45),STEEL,6)
        body(h,s,(105,200))
        line(h,(249,136),width=13);line((249,136),(280,157),width=11)
        line((263,149),(290,149),STEEL,8)
        y=164-66*t
        arm(s,(132,y),48)
        line((76,y),(188,y),INK,5)
        for x in (94,170):
            d.ellipse((x-8,y-16,x+8,y+16),fill=ORANGE)
    elif kind in ("wide-incline-pushup","suspension-pushup","pushup-side-plank","burpee"):
        turn_phase=(phase*2)%1
        if kind=="pushup-side-plank":
            t=sin(2*pi*turn_phase)**2 if turn_phase<.5 else 0
        elevated=kind in ("wide-incline-pushup","suspension-pushup")
        y=187 if elevated else 247
        h=(142,180+25*t) if elevated else (151,158+44*t)
        s=(244,132+35*t) if elevated else (243,148+46*t)
        w=(258,y)
        if kind=="wide-incline-pushup":
            line((220,y),(309,y),STEEL,10);line((288,y),(288,249),STEEL,8)
            line((244,y),(244,249),STEEL,8)
        if kind=="suspension-pushup":
            line((265,42),(348,42),STEEL,8);line((347,42),(347,249),STEEL,8)
            w=(250+17*t,181+7*t)
            line((308,42),w,ORANGE,4)
        if kind=="burpee":
            # Stand, crouch, kick back, lower, rise, tuck, then jump.
            poses=[((190,158),(190,108),(202,166),(190,203),(190,247)),
                   ((159,192),(222,192),(245,247),(127,226),(114,247)),
                   ((146,162),(243,149),(252,247),(97,203),(52,247)),
                   ((146,212),(243,217),(252,247),(97,225),(52,247)),
                   ((146,162),(243,149),(252,247),(97,203),(52,247)),
                   ((159,192),(222,192),(245,247),(127,226),(114,247)),
                   ((190,153),(190,98),(190,48),(190,190),(190,229))]
            pos=phase*len(poses);i=int(pos);v=(1-cos(pi*(pos-i)))/2
            h,s,w,k,f=[tuple(a+(b-a)*v for a,b in zip(p,q)) for p,q in zip(poses[i],poses[(i+1)%len(poses)])]
        else:
            k=((h[0]+65)/2,(h[1]+246)/2);f=(65,246)
        line(h,k,width=15);line(k,f,width=12);line(f,(f[0]-14,f[1]),width=9)
        body(h,s,(s[0]+19,s[1]-14))
        arm(s,w,47)
        if kind=="pushup-side-plank":
            roll=sin(2*pi*turn_phase)**2 if turn_phase>=.5 else 0
            turn=1 if phase<.5 else -1
            reach=(s[0]+turn*52*roll,s[1]+67*(1-roll)-75*roll)
            arm(s,reach,43,-turn)
    else:
        floor="floor" in kind
        incline="incline" in kind
        bench_y=190 if not floor else 230
        h=(209,bench_y-13)
        s=(123,bench_y-(57 if incline else 14))
        if not floor:
            line((94,s[1]+14),(241,bench_y),STEEL,13)
            line((123,s[1]+14),(123,249),STEEL,8)
            line((217,bench_y),(217,249),STEEL,8)
        k=(269,bench_y-22);f=(297,246)
        line(h,k,width=13);line(k,f,width=11);line(f,(318,246),width=9)
        body(h,s,(99,s[1]-7))
        for side in (1,-1):
            shoulder=(s[0]+side*10,s[1]+side*4)
            single=kind in ("single-floor","single-fly")
            v=t if kind!="alternating-floor" else max(0,side*sin(2*pi*phase))**2
            if single and side==1:
                w=(207,225 if floor else bench_y+8)
            elif kind=="single-fly":
                angle=v*pi/2
                w=(shoulder[0]-81*sin(angle),shoulder[1]-81*cos(angle))
            else:
                w=(shoulder[0]+side*(10+15*v),shoulder[1]-88+63*v)
            arm(shoulder,w,45,side)
            if single and side==1:
                continue
            if kind=="band-press":
                line((s[0]+side*10,s[1]+13),w,ORANGE,3)
            elif floor:
                d.arc((w[0]-9,w[1]-15,w[0]+9,w[1]+1),180,360,fill=STEEL,width=4)
                dot((w[0],w[1]-13),10,STEEL)
            else:
                line((w[0]-15,w[1]-6),(w[0]+15,w[1]-6),STEEL,6)
                for x in (w[0]-14,w[0]+14):
                    d.rounded_rectangle((x-5,w[1]-16,x+5,w[1]+4),3,fill=STEEL)
    return im.quantize(64)


def render(name):
    frames=[draw(name,i/48) for i in range(48)]
    frames[0].save(OUT/(name+".gif"),save_all=True,append_images=frames[1:],loop=0,duration=70,optimize=True)


if __name__=="__main__":
    for name in ("neutral-flat","neutral-incline","single-floor","alternating-floor",
                 "band-press","pushup-side-plank","single-fly","wide-incline-pushup",
                 "suspension-pushup","iron-cross","incline-cable-press","alternating-cable-fly","burpee","glute-kickback","decline-smith","clean-and-jerk",
                 "cable-lateral-raise","seated-cable-row","cable-hip-adduction",
                 "cable-curl","cable-pushdown","cable-wrist-curl","cable-crunch","wall-calf-stretch"):
        render(name)
