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
FAST = (450, 1000, 190, 800)
robot.settings(*FAST)

STEP = 40            # size of the squares used to look for a route, mm
WALL = 115           # closest the robot's centre may be to a wall
at = [2182, 571.5, 180]  # where the robot should be: x, y, heading
blocks = []          # pieces on the mat: [x, y, half width, half height, kind]
carried = []


def face(heading):
    robot.turn((at[2] - heading + 180) % 360 - 180)
    at[2] = heading % 360


def forward(mm):
    robot.straight(mm)
    at[0] += mm * cos(radians(at[2]))
    at[1] += mm * sin(radians(at[2]))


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


def close_claw():
    front_claw.run_until_stalled(550, then=Stop.HOLD, duty_limit=50)


def half_open():
    front_claw.run_target(550, 50)


def tuck_back_claw():
    back_claw.run_until_stalled(550, then=Stop.HOLD, duty_limit=50)


# How each kind of piece is held: distance from the wheels to the piece, claw angle to approach it, claw angle to let go
HOLD = {"note": (90, 50, 50), "inst": (90, 50, 50), "mic": (115, 50, 35), "cable": (100, 6, 11)}


def side(x, y, wanted, mine=None):  # heading from which the robot has the most room to reach (x, y)
    best, room = 270, -999
    for h in ([wanted] if wanted is not None else [270, 90, 180, 0]):
        px, py = x - 200 * cos(radians(h)), y - 200 * sin(radians(h))
        others = [b for b in blocks if b is not mine]
        free = min([max(abs(px - b[0]) - b[2], abs(py - b[1]) - b[3]) for b in others] + [150])
        wall = min(px, 2362 - px, py, 1143 - py) - 110
        r = min(free - 100, 50) + min(wall, 0) * 5
        if mine and mine[4] == "cable" and h in (0, 180):
            r -= 500  # a cable is gripped across its short side
        if r > room:
            best, room = h, r
    if room < -10:
        print("NO FREE SPACE to stand", 200, "mm from", round(x), round(y), "with heading", best)
    return best


def near_piece(x, y):
    for b in blocks:
        if abs(b[0] - x) < 60 and abs(b[1] - y) < 60:
            return b
    return None


def pick(x, y, heading=None):  # takes the piece at (x, y); without a heading it uses the side with more room
    piece = near_piece(x, y)
    heading = side(x, y, heading, piece)
    c, s = cos(radians(heading)), sin(radians(heading))
    reach, opening = HOLD.get(piece[4] if piece else "note", HOLD["note"])[:2]
    go_to(x - 200 * c, y - 200 * s)
    face(heading)
    front_claw.run_target(550, opening)
    forward(200 - reach)
    close_claw()
    forward(reach - 200)
    if piece:
        blocks.remove(piece)
        carried.append(piece)
        if piece[4] in ("mic", "cable"):  # tall or long pieces: turn slowly
            robot.settings(400, 700, 150, 500)
            if piece[4] == "mic":
                robot.settings(280, 250, 90, 180)


def place(x, y, heading=None):  # leaves the gripped piece centred on (x, y)
    if heading is None:  # targets by the left wall are reached facing it
        heading = 180 if x < 420 else side(x, y, None)
    c, s = cos(radians(heading)), sin(radians(heading))
    piece = carried.pop() if carried else [x, y, 40, 40, "note"]
    carried.append(piece)
    reach, _, opening = HOLD.get(piece[4], HOLD["note"])
    go_to(x - 200 * c, y - 200 * s)
    face(heading)
    forward(200 - reach)
    if piece[4] == "mic":  # tall: let it settle and open slowly so it does not fall
        wait(300)
        front_claw.run_target(150, opening)
        wait(300)
        robot.settings(120, 300, 150, 500)
        forward(-30)
        robot.settings(400, 700, 150, 500)
        forward(reach - 170)
    else:
        front_claw.run_target(550, opening)
        forward(reach - 200)
    close_claw()
    robot.settings(*FAST)
    carried.clear()
    w = max(piece[2], piece[3])
    blocks.append([x, y, w, w, piece[4]])


def back_into_wall(ms):
    back_claw.run_target(550, -24)  # so the wall touches the robot, not the claw
    robot.drive(-120, 0)
    wait(ms)
    robot.stop()
    wait(150)
    robot.reset(0, 0)


def realign(wall, x=930):  # backs into the "top" or "bottom" wall at x, to remove the accumulated error
    top = wall == "top"
    go_to(x, 923 if top else 220)
    face(270 if top else 90)
    back_into_wall(1700)
    at[1] = 1083 if top else 60
    forward(140)
    tuck_back_claw()


def square_up():  # backs into the right wall, only from the start
    back_into_wall(1500)
    robot.straight(120)
    tuck_back_claw()
    close_claw()
