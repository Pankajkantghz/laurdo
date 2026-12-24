"""Original animated diagrams for corrections from the 124-extra exercise review."""
from math import cos, pi
from pathlib import Path
from PIL import Image, ImageDraw

DESTINATION = Path(__file__).resolve().parents[2] / 'client/public/exercise-corrections'
DESTINATION.mkdir(exist_ok=True)
BODY, KIT, ACTIVE = '#e7ebeb', '#78898c', '#fd6929'

# Each pose stores head, shoulders, hips, both knees and feet, both elbows and hands.
def pose(head, shoulder, hip, knee1, foot1, knee2, foot2, elbow1, hand1, elbow2, hand2):
    return head, shoulder, hip, knee1, foot1, knee2, foot2, elbow1, hand1, elbow2, hand2


def lunge(reverse):
    standing = pose((186,86),(188,110),(194,167),(191,206),(186,248),(202,206),(204,248),
                    (179,136),(181,162),(202,137),(203,161))
    if reverse:
        split = pose((173,91),(174,116),(176,171),(173,206),(169,248),(220,213),(255,245),
                     (162,140),(168,162),(188,141),(194,164))
        bottom = pose((183,120),(186,145),(188,200),(160,196),(153,248),(219,235),(255,245),
                      (176,171),(180,195),(198,173),(207,196))
    else:
        split = pose((202,91),(205,116),(207,171),(231,207),(248,248),(191,211),(174,245),
                     (193,141),(196,165),(217,139),(221,162))
        bottom = pose((216,120),(218,145),(220,200),(252,199),(253,248),(201,235),(173,245),
                      (207,170),(210,193),(231,171),(235,196))
    poses = [standing, split, bottom, split]
    if reverse:
        return [tuple((384-x,y) for x,y in frame) for frame in poses]
    return poses


def standing_lift(shoulder_y, hip_y, knee, elbow, hand):
    return pose((191,shoulder_y-25),(192,shoulder_y),(194,hip_y),knee,(165,245),
                (384-knee[0],knee[1]),(219,245),elbow,hand,
                (384-elbow[0],elbow[1]),(384-hand[0],hand[1]))


def jerk():
    rack = standing_lift(111,173,(168,207),(146,135),(151,114))
    dip = standing_lift(126,187,(166,217),(146,150),(151,129))
    drive = standing_lift(104,167,(167,202),(151,92),(151,66))
    catch = standing_lift(127,186,(161,212),(157,86),(153,49))
    stand = standing_lift(109,169,(172,205),(155,69),(153,38))
    return [rack,rack,dip,drive,catch,catch,stand,stand,drive]


def pushup():
    top = pose((266,133),(243,151),(156,180),(104,212),(51,247),(103,216),(53,247),
               (248,195),(251,246),(253,195),(261,246))
    bottom = pose((278,190),(251,204),(163,214),(109,228),(55,246),(108,231),(56,246),
                  (229,224),(251,246),(239,225),(261,246))
    return [top,bottom]


def squeeze():
    bottom = pose((112,172),(139,176),(221,185),(261,172),(281,245),(269,177),(291,245),
                  (130,193),(157,157),(151,197),(175,157))
    top = pose((112,172),(139,176),(221,185),(261,172),(281,245),(269,177),(291,245),
               (149,130),(157,92),(168,128),(175,92))
    return [bottom,top]


def commando():
    def position(shift, height):
        return pose((192+shift,height-23),(192+shift,height),(192+shift,height+57),
                    (182+shift,height+94),(182+shift,height+123),(202+shift,height+95),(202+shift,height+124),
                    (164+shift,(height+86)/2),(182,61),(213+shift,(height+86)/2),(202,52))
    return [position(0,123),position(-23,72),position(0,123),position(23,72)]


def draw(kind, points):
    head,s,h,k1,f1,k2,f2,e1,w1,e2,w2=points
    im=Image.new('RGB',(384,288),'#141717')
    d=ImageDraw.Draw(im)
    def line(a,b,color=BODY,width=10):
        d.line((a,b),fill=color,width=width)
    def dot(point,r,color):
        x,y=point
        d.ellipse((x-r,y-r,x+r,y+r),fill=color)
    line((25,250),(359,250),'#394344',2)
    if kind=='dumbbell-squeeze-press':
        line((91,195),(239,195),KIT,12)
        line((111,196),(111,249),KIT,8);line((217,196),(217,249),KIT,8)
    if kind=='commando-pull-ups':
        line((126,86),(259,28),KIT,6)
        line((126,86),(126,245),KIT,7);line((259,28),(259,245),KIT,7)
    for k,f in [(k2,f2),(k1,f1)]:
        line(h,k,width=14);line(k,f,width=11);line(f,(f[0]+12,f[1]),width=8)
    line(h,s,ACTIVE,22);dot(head,16,BODY)
    for e,w in [(e2,w2),(e1,w1)]:
        line(s,e,width=11);line(e,w,width=8);dot(w,5,BODY)
    if kind=='push-jerk':
        y=w1[1]
        line((78,y),(306,y),KIT,6)
        for x in (102,282):d.ellipse((x-8,y-18,x+8,y+18),fill=KIT)
    elif kind=='dumbbell-squeeze-press':
        for x,y in (w1,w2):
            d.rounded_rectangle((x-9,y-16,x+9,y+5),2,fill=KIT)
    elif kind=='resistance-band-push-ups':
        across=(s[0]-10,s[1]-9)
        d.line((w1,across,(s[0]+6,s[1]-10),w2),fill='#ffa035',width=4)
    return im


if __name__=='__main__':
    definitions={
        'forward-lunges':lunge(False),'reverse-lunges':lunge(True),'push-jerk':jerk(),
        'resistance-band-push-ups':pushup(),'dumbbell-squeeze-press':squeeze(),
        'commando-pull-ups':commando(),
    }
    for kind, poses in definitions.items():
        frames=[]
        for i in range(64):
            position=i*len(poses)/64
            index=int(position)
            amount=(1-cos(pi*(position-index)))/2
            points=[tuple(a+(b-a)*amount for a,b in zip(p,q))
                    for p,q in zip(poses[index],poses[(index+1)%len(poses)])]
            frames.append(draw(kind,points).quantize(64))
        frames[0].save(DESTINATION/(kind+'.gif'),save_all=True,append_images=frames[1:],duration=60,loop=0)
        frames[0].save(DESTINATION/(kind+'.png'))
