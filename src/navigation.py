# Navigation library for reference solutions. It goes in the team.py file of the program.
# The coach's program decides what to do; this file does the geometry and finds a way around the pieces.
from pybricks.hubs import PrimeHub
from pybricks.pupdevices import Motor, ColorSensor
from pybricks.parameters import Port, Direction, Stop, Color
from pybricks.robotics import DriveBase
from pybricks.tools import wait, StopWatch
from umath import atan2, degrees, sqrt, sin, cos, radians

hub = PrimeHub()
left_motor = Motor(Port.A, Direction.COUNTERCLOCKWISE)
right_motor = Motor(Port.B)
front_claw = Motor(Port.C, Direction.COUNTERCLOCKWISE, gears=[24, 40])
back_claw = Motor(Port.D, Direction.COUNTERCLOCKWISE, gears=[24, 40])
side_sensor = ColorSensor(Port.E)
floor_sensor = ColorSensor(Port.F)
robot = DriveBase(left_motor, right_motor, wheel_diameter=55.8, axle_track=88.6)
hub.imu.settings(heading_correction=361.4)
robot.use_gyro(True)
FAST = (440, 1500, 400, 1800)
SLOW = (440, 1200, 280, 1000)    # with a cable, which is long
GENTLE = (400, 600, 160, 400)    # with the microphone, which is tall
robot.settings(*FAST)

STEP = 40            # size of the squares used to look for a route, mm
WALL = 115           # closest the robot's centre may be to a wall
at = [2182, 571.5, 180]  # where the robot should be: x, y, heading
blocks = []          # pieces on the mat: [x, y, half width, half height, kind]
carried = []         # what each claw holds: [claw, piece]
notes = {"red": (1494.5, 1059.5), "green": (1626.5, 1059.5)}  # these two never change place; read_notes() adds the rest
WHITE = Color(0, 0, 65)  # from this distance the sensor sees white as gray
side_sensor.detectable_colors([Color.BLUE, Color.YELLOW, WHITE, Color.BLACK])


zero = [180]         # heading of the robot when its gyro reads 0


def follow(readings):  # adds what the wheels and the gyro really measured until the movement ends and the robot is still
    before, still = robot.distance(), 0
    while still < readings:
        still = still + 1 if robot.done() else 0
        wait(10)
        now, a = robot.distance(), radians(zero[0] - robot.angle())
        at[0] += (now - before) * cos(a)
        at[1] += (now - before) * sin(a)
        before = now


def face(heading):
    turn = (at[2] - heading + 180) % 360 - 180
    at[2] = heading % 360
    if abs(turn) > 0.3:
        robot.turn(turn, wait=False)
        follow(4)


def forward(mm):
    robot.straight(mm, wait=False)
    follow(2)


def gap(x, y):  # free space between a point and the nearest piece
    best = 999
    for bx, by, w, h, _ in blocks:
        dx, dy = max(0, abs(x - bx) - w), max(0, abs(y - by) - h)
        best = min(best, sqrt(dx * dx + dy * dy))
    return best


def clear(a, b, need):  # is the straight line free? The ends may be tighter: the robot already is, or has to be, there
    long = sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)
    n = int(long / 20) + 1
    for i in range(n + 1):
        x, y = a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n
        if gap(x, y) < min(need, gap(*a) if i * 20 < 80 else need, gap(*b) if (n - i) * 20 < 80 else need) - 1:
            return False
    return True


def route(goal):  # shortest way around the pieces, as a list of points
    start = (at[0], at[1])
    need = 128 if carried else 108
    if clear(start, goal, need):
        return [goal]
    cell = lambda p: (int(p[0] // STEP), int(p[1] // STEP))
    middle = lambda c: (c[0] * STEP + STEP / 2, c[1] * STEP + STEP / 2)
    end, first = cell(goal), cell(start)
    cost, came, todo = {first: 0}, {}, [(0, first)]
    while todo:
        todo.sort()
        now = todo.pop(0)[1]
        if now == end:
            break
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            c = (now[0] + dx, now[1] + dy)
            x, y = middle(c)
            near_end = max(abs(c[0] - end[0]), abs(c[1] - end[1])) < 2 or max(abs(c[0] - first[0]), abs(c[1] - first[1])) < 2
            if not (WALL <= x <= 2362 - WALL and WALL <= y <= 1143 - WALL) and c != end or not near_end and gap(x, y) < need:
                continue
            d = cost[now] + sqrt(dx * dx + dy * dy)
            if d < cost.get(c, 1e9):
                cost[c], came[c] = d, now
                todo.append((d + sqrt((c[0] - end[0]) ** 2 + (c[1] - end[1]) ** 2), c))
    if end not in came:
        print("NO FREE ROUTE to", round(goal[0]), round(goal[1]))
        return [goal]
    path, c = [goal], came[end]
    while c != first:
        path.append(middle(c))
        c = came[c]
    path = path[::-1]
    out, here = [], start  # keep only the turns that are needed
    while path:
        k = len(path) - 1
        while k > 0 and not clear(here, path[k], need):
            k -= 1
        here = path[k]
        out.append(here)
        path = path[k + 1:]
    return out


def go_to(x, y):
    for px, py in route((x, y)):
        dx, dy = px - at[0], py - at[1]
        if sqrt(dx * dx + dy * dy) > 3:
            face(degrees(atan2(dy, dx)))
            forward(sqrt(dx * dx + dy * dy))


EYE = 57            # floor sensor ahead of the wheels, mm


CLAWS = {"front": front_claw, "back": back_claw}


def close_claw(claw="front", speed=900):
    CLAWS[claw].run_until_stalled(speed, then=Stop.HOLD, duty_limit=50)


def half_open(claw="front"):
    CLAWS[claw].run_target(900, 50)


# How each kind of piece is held: distance from the wheels to the piece when gripping it and when leaving it,
# claw angle to approach it, claw angle to let go, and free space needed to turn in front of it
HOLD = {"note": (90, 95, 50, 50, 172), "inst": (90, 90, 50, 50, 175), "mic": (115, 113, 50, 35, 200), "cable": (100, 100, 6, 11, 200)}


def side(x, y, wanted, mine=None, room_to_turn=200):  # heading from which the robot has the most room to reach (x, y)
    best, room = 270, -999
    for h in ([wanted] if wanted is not None else [270, 90, 180, 0]):
        px, py = x - room_to_turn * cos(radians(h)), y - room_to_turn * sin(radians(h))
        others = [b for b in blocks if b is not mine]
        free = min([max(abs(px - b[0]) - b[2], abs(py - b[1]) - b[3]) for b in others] + [150])
        wall = min(px, 2362 - px, py, 1143 - py) - 110
        r = min(free - 100, 50) + min(wall, 0) * 5
        if mine and mine[4] == "cable" and h in (0, 180):
            r -= 500  # a cable is gripped across its short side
        if r > room:
            best, room = h, r
    if room < -10:
        print("NO FREE SPACE to stand", room_to_turn, "mm from", round(x), round(y), "with heading", best)
    return best


def near_piece(x, y):
    for b in blocks:
        if abs(b[0] - x) < 60 and abs(b[1] - y) < 60:
            return b
    return None


def read_notes():  # passes in front of the notes that change place and reads their colours with the side sensor
    names = {Color.BLUE: "blue", Color.YELLOW: "yellow", WHITE: "white", Color.BLACK: "black"}
    for x in (2060, 1890, 1758, 1363, 1231):
        px, py = x + 48, 955  # the sensor is 48 mm ahead of the wheels and looks to the right
        face(degrees(atan2(py - at[1], px - at[0])))
        forward(sqrt((px - at[0]) ** 2 + (py - at[1]) ** 2))
        if x < 2000:
            face(180)
            color = side_sensor.color()
            if color in names:
                notes[names[color]] = (x + 0.5, 1059.5)
    missing = [n for n in names.values() if n not in notes]
    if missing:
        print("NOT READ:", missing)
    go_to(at[0] - 100, 895)


def approach(heading, claw):  # the back claw works in reverse
    face(heading if claw == "front" else heading + 180)


def advance(x, y, distance, heading, claw):  # moves until the piece's point (x, y) is at that distance from the wheels
    mm = (x - at[0]) * cos(radians(heading)) + (y - at[1]) * sin(radians(heading)) - distance
    forward(mm if claw == "front" else -mm)


def pace():  # as fast as the most delicate piece in the claws allows
    kinds = [p[4] for _, p in carried]
    robot.settings(*(GENTLE if "mic" in kinds else SLOW if "cable" in kinds else FAST))


def pick(x, y, heading=None, claw="front"):  # takes the piece at (x, y); without a heading it uses the side with more room
    piece = near_piece(x, y)
    reach, _, opening, _, space = HOLD.get(piece[4] if piece else "note")
    heading = side(x, y, heading, piece, space)
    c, s = cos(radians(heading)), sin(radians(heading))
    go_to(x - space * c, y - space * s)
    approach(heading, claw)  # the claw opens after turning, so it does not sweep the pieces next to it
    CLAWS[claw].run_target(900, opening)
    advance(x, y, reach, heading, claw)
    close_claw(claw, 550 if piece and piece[4] in ("mic", "cable") else 900)
    if piece:
        blocks.remove(piece)
        carried.append([claw, piece])
        pace()
    advance(x, y, space, heading, claw)


def place(x, y, heading=None, claw="front"):  # leaves the piece of that claw centred on (x, y)
    held = [c for c in carried if c[0] == claw]
    piece = held[0][1] if held else [x, y, 40, 40, "note"]
    _, reach, _, opening, space = HOLD[piece[4]]
    if heading is None:  # targets by the left wall are reached from the right
        heading = 180 if x < 420 else side(x, y, None, None, space)
    c, s = cos(radians(heading)), sin(radians(heading))
    go_to(x - space * c, y - space * s)
    approach(heading, claw)
    if piece[4] == "mic":  # tall: arrive slowly, let it settle and open slowly so it does not fall
        robot.settings(250, 300, 150, 500)
        advance(x, y, reach, heading, claw)
        wait(200)
        CLAWS[claw].run_target(400, opening)
        wait(200)
    else:
        advance(x, y, reach, heading, claw)
        CLAWS[claw].run_target(550 if piece[4] == "cable" else 900, opening)
        if piece[4] == "cable":  # let it settle and leave slowly, or the claw drags it
            wait(150)
            robot.settings(200, 400, 280, 1000)
            advance(x, y, reach + 45, heading, claw)
            pace()
    advance(x, y, space, heading, claw)
    CLAWS[claw].run_target(900, 95, wait=False)
    if held:
        carried.remove(held[0])
    pace()
    wide, deep = max(piece[2], piece[3]), min(piece[2], piece[3])
    blocks.append([x, y, wide, deep, piece[4]] if heading in (90, 270) else [x, y, deep, wide, piece[4]])


def push(x1, y1, x2, y2):  # goes to the first point and drives to the second with the arms straight, pushing what is in between
    go_to(x1, y1)
    front_claw.run_target(900, 62, wait=False)
    face(degrees(atan2(y2 - y1, x2 - x1)))
    robot.settings(330, 700, 190, 800)
    pushed = [b for b in blocks if b[4] == "inst" and abs((b[0] - x1) * (y2 - y1) - (b[1] - y1) * (x2 - x1)) < 60 * sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)]
    forward(sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2))
    front_claw.run_target(900, 40)  # let go before leaving, or the claw drags the last piece
    forward(-60)
    pace()
    for b in pushed:
        blocks.remove(b)


def back_into_wall(gap):  # gap: distance to the wall, mm
    back_claw.run_target(900, -24)  # so the wall touches the robot, not the claw
    robot.drive(-200, 0)
    wait(gap * 5 + 300)
    robot.stop()
    wait(150)
    robot.reset(0, 0)
    zero[0] = at[2]


def realign(wall, x=930):  # backs into the "top" or "bottom" wall at x, to remove the accumulated error
    top = wall == "top"
    go_to(x, 923 if top else 220)
    face(270 if top else 90)
    back_into_wall(160)
    at[1] = 1083 if top else 60
    forward(110)
    close_claw("back")


def find_line(x):  # crosses the black line at x going right, close to the bottom wall, and corrects the position with it
    if at[1] < 245:  # far enough to turn without touching the pieces by the wall
        face(90)
        forward(250 - at[1])
    face(0)
    forward(max(0, x - 95 - at[0]))  # the floor sensor goes ahead of the wheels
    start, inside = robot.distance(), []
    robot.settings(150, 800, 190, 800)
    robot.straight(75, wait=False)
    here = at[0]
    while not robot.done():
        if floor_sensor.reflection() < 45:
            inside.append(robot.distance() - start)
        wait(4)
    pace()
    at[0] = here + robot.distance() - start
    if inside and inside[-1] - inside[0] < 40:
        seen = here + (inside[0] + inside[-1]) / 2 + EYE  # where the line would be if the position were right
        at[0] += x - seen
    else:
        print("LINE NOT FOUND near x =", x)


def square_up():  # backs into the right wall, only from the start
    back_into_wall(120)
    at[0] = 2302
    forward(120)
    close_claw("back")
    close_claw()
