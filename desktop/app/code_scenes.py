"""Editable sources for the built-in Code Heart collection."""

# Keep IDs stable so existing admin visibility preferences still apply.
SCENES = [
    ("代码浪漫", "Heart in Bloom", "heart", "#26113c", "#100922", "#fa68ab", "#ac76ff", "让心跳有形状"),
    ("霓虹心跳", "Heart Signal", "heart", "#23102a", "#080b22", "#ff735d", "#ffbb77", "把瞬间写成永恒"),
    ("电子心脏", "Electric Pulse", "pulse", "#072a3d", "#090e29", "#53fbe4", "#598aff", "下一秒  为你闪烁"),
    ("月光轨迹", "Moonlit Orbit", "orbit", "#252047", "#080d28", "#b9a2ff", "#78ebff", "月光不必写完"),
    ("像素心事", "Pixel Crush", "pulse", "#271354", "#11112a", "#b8a5ff", "#fc85ed", "一点一点靠近"),
    ("星愿之树", "Wish Tree", "tree", "#103b35", "#071d26", "#72f6be", "#ffda8b", "把愿望挂在星空"),
    ("极夜飞雪", "Polar Snow", "rain", "#143f59", "#080f2b", "#9eefef", "#7594ff", "雪落成一封信"),
    ("盛夏烟火", "Summer Fireworks", "fire", "#30193d", "#0c1128", "#ff9d67", "#ff82c9", "这一刻  为你盛放"),
    ("银河来信", "Meteor Letter", "rain", "#14274b", "#080e25", "#b6c8ff", "#ca90ff", "有光穿过长夜"),
    ("永不凋谢", "Velvet Rose", "bloom", "#431331", "#1a0a23", "#ff7297", "#ffb27b", "一朵写给你的玫瑰"),
    ("星环纪行", "Saturn Drift", "orbit", "#1b2544", "#080d28", "#f7bd83", "#70d6ff", "我们在光里相遇"),
    ("重力舞台", "Gravity Lab", "bounce", "#1b2451", "#061a29", "#74ecff", "#ff8ccc", "重力也有节奏"),
    ("星图低语", "Atlas of Stars", "fire", "#11304f", "#130b2e", "#8df1ff", "#e7a5ff", "每一点光都在回应"),
    ("光年时钟", "Clock of Light", "clock", "#332344", "#111321", "#ffcf87", "#7bedeb", "此刻值得被记住"),
    ("极光螺旋", "Aurora Helix", "dna", "#122f3e", "#15112d", "#7bfdc6", "#a99aff", "两条光带  一次相逢"),
    ("棱镜声浪", "Prism Waves", "wave", "#291d49", "#091935", "#fc91e6", "#70baff", "让颜色听见你"),
    ("晚安电台", "Midnight Radio", "wave", "#2c1e49", "#101827", "#fcb1a0", "#a990ff", "今晚把频道留给你"),
]

SCRIPT = '''import math
import random
from stage import Stage

random.seed(24 + number)
sin, cos, tau = math.sin, math.cos, math.tau
stage = Stage(top, bottom)
cx, cy = 270, 463
dust = [(random.uniform(30, 510), random.uniform(215, 728),
         random.random(), random.random()) for i in range(130)]

def ribbon(rx, ry, angle, phase, shade, width):
    pts = []
    for k in range(97):
        u = k * tau / 96 + phase
        x, y = rx * cos(u), ry * sin(u)
        pts.append((cx + x*cos(angle)-y*sin(angle), cy+x*sin(angle)+y*cos(angle)))
    stage.line_strip(pts, shade, width)

def spark(x, y, size, shade):
    stage.circle(x, y, size, shade)
    if size > 2.3:
        stage.line(x-size*2, y, x+size*2, y, shade, 1)
        stage.line(x, y-size*2, x, y+size*2, shade, 1)

for f in range(40):
    t = f * tau / 40
    stage.sky(top, bottom)
    stage.haze(cx+45*cos(t), cy+55*sin(t), 288, b)
    stage.haze(cx-62*cos(t), cy-50*sin(t), 225, a)
    stage.rect(25, 30, 490, 899, outline="#4b4269", width=1)
    stage.line(55, 195, 485, 195, "#4b4269", 1)
    stage.line(55, 744, 485, 744, "#4b4269", 1)
    for x, y, p, q in dust:
        k = (1 + sin(t + p*tau))/2
        spark(x+8*sin(t+q*tau), y+12*cos(t+p*tau), 0.6+2.1*k*q,
              a if k>.79 else "#645784")

    if style == "heart":
        for layer in range(7):
            s = (7 + layer * .76) * (1 + .057*sin(t+layer*.2))
            points = []
            for k in range(121):
                u = k*tau/120
                x = cx + 16*sin(u)**3*s
                y = cy - s*(13*cos(u)-5*cos(2*u)-2*cos(3*u)-cos(4*u))
                points.append((x, y))
                if (k+f+layer*7)%17 == 0:
                    spark(x, y, 2.6 if layer%2 else 1.7, "#fff5ff")
            stage.line_strip(points, a if layer%2 else b, 2 if layer==6 else 1)
        ribbon(214, 45, -.25, t, "#6a568d", 1)
    elif style in ("orbit", "clock"):
        for k in range(7):
            ribbon(71+k*21, (71+k*21) if style=="clock" else 23+k*6,
                   k*.18-.55, t, a if k%2 else b, 1)
        stage.circle(cx, cy, 45, top, a, 2)
        for k in range(12):
            u = k*tau/12
            spark(cx+178*cos(u+t*.2), cy+178*sin(u+t*.2), 1.5+(k%4==0), a)
        if style == "clock":
            stage.line(cx, cy, cx+113*sin(t), cy-113*cos(t), a, 4)
            stage.line(cx, cy, cx+77*sin(t*.4), cy-77*cos(t*.4), b, 6)
        else:
            for k in range(8):
                u = t + k*.7
                spark(cx+(76+k*18)*cos(u), cy+(41+k*8)*sin(u), 3+k*.8, a if k%2 else b)
    elif style in ("wave", "dna", "pulse"):
        for row in range(7):
            pts = []
            for x in range(61, 481, 4):
                if style == "dna":
                    y = cy + (82-row*4)*sin((x-61)/41+t+row*math.pi*.3)
                elif style == "pulse":
                    y = cy + (72-row*5)*sin(x/20+t)*math.exp(-((x-cx)/93)**2)+(row-3)*25
                else:
                    y = cy+(row-3)*29+(24+row*3)*sin(x/43+t+row*.43)+13*cos(x/24-t)
                pts.append((x,y))
            stage.line_strip(pts, a if row%2 else b, 2)
            for j in range((f+row*13)%17, len(pts), 17):
                spark(*pts[j], 3, "#f7ebff")
    elif style in ("bloom", "fire"):
        for k in range(10):
            u = k*tau/10 + .6*sin(t)
            points = []
            for j in range(77):
                v = j*tau/76
                r = (97+59*cos((3 if style=="bloom" else 5)*v+t+k*.19))*(.48+k*.054)
                points.append((cx+cos(v+u)*r*1.35, cy+sin(v+u)*r*1.35))
            stage.line_strip(points, a if k%2 else b, 2)
            for j in range((f+k*3)%15, 76, 15):
                spark(*points[j], 2.9, "#fff3df")
    elif style == "tree":
        for i in range(280):
            z = i/279
            u = z*tau*7+t
            x = cx+174*z*cos(u)
            y = cy-157+326*z+z*28*sin(u)
            spark(x,y,1.3+(i%13==0)*2, a if i%3 else b)
        stage.star(cx,cy-168,24+4*sin(t),b)
        ribbon(190,36,0,t,b,2)
    elif style == "rain":
        for i, (x, y, p, q) in enumerate(dust[:57]):
            y = 225+(y-225+f*(2+10*p))%490
            x = x + 24*sin(t+p*tau)
            stage.line(x-12*p,y-26*p,x,y,a if i%2 else b,1+int(p))
            spark(x,y,2+p*2,"#f8f2ff")
        for k in range(6):
            ribbon(84+k*23,26+k*8,-.52+k*.22,t,a if k%2 else b,1)
    else:
        for k in range(9):
            u = t+k*tau/9
            x = cx+160*cos(u)
            y = cy+114*sin(u)*cos(2*u)
            stage.circle(x,y,12+k*2,outline=a if k%2 else b,width=2)
            spark(x,y,4,"#fff4fa")
        ribbon(190,88,.42,t,b,1)

    stage.text(cx, 75, "CODE HEART   /   STUDIO", "#e4d7f0", 18, center=True)
    stage.text(cx, 119, english.upper(), "#fcf2ff", 29, center=True)
    stage.text(cx, 766, title, "#fff0fc", 50, center=True)
    stage.text(cx, 840, caption, a, 21, center=True)
    stage.text(cx, 887, format(number, "02d") + "   /   MOTION COLLECTION", "#bcaacd", 15, center=True)
    stage.next()

print(title + " · " + caption)
'''


def refresh_examples(examples):
    if len(examples) != len(SCENES):
        raise ValueError("Motion collection and IDs do not match")
    for index, (example, scene) in enumerate(zip(examples, SCENES), 1):
        title, english, style, top, bottom, a, b, caption = scene
        config = dict(number=index, title=title, english=english, style=style,
                      top=top, bottom=bottom, a=a, b=b, caption=caption)
        example.update(title=title, title_en=english, hint=caption, hint_en=english,
                       accent=a, source="\n".join(f"{key} = {value!r}" for key, value in config.items())
                       + "\n\n" + SCRIPT)
