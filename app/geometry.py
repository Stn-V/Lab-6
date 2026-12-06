"""Геометрия: модель буквы V и матричные операции (чистый Python, без numpy).

Соглашение: вектор-столбец, однородные координаты (x, y, z, 1).
Результат операции накапливается как M_new = Op · M_old.
"""
import math

# ---------- Лаб. 6a: каркасная модель буквы V ----------
# Контур буквы (в плоскости Oxy), 7 вершин, обход по контуру.
# Края плеч параллельны (наклон 0.35 по x на единицу y).
_OUTLINE = [
    (-3.0, 3.0),    # 0 левый верх, внешний
    (-1.5, 3.0),    # 1 левый верх, внутренний
    (0.0, -1.286),  # 2 внутренняя вершина «V»
    (1.5, 3.0),     # 3 правый верх, внутренний
    (3.0, 3.0),     # 4 правый верх, внешний
    (0.9, -3.0),    # 5 правый низ
    (-0.9, -3.0),   # 6 левый низ
]
_DEPTH = 0.75  # полутолщина по оси Oz

n = len(_OUTLINE)
# Массив координат вершин: 0..6 — передняя грань (z=+d), 7..13 — задняя (z=-d)
VERTICES = [[x, y, _DEPTH] for x, y in _OUTLINE] + [[x, y, -_DEPTH] for x, y in _OUTLINE]
# Рёбра: передний контур, задний контур, боковые рёбра
EDGES = (
    [[i, (i + 1) % n] for i in range(n)]
    + [[n + i, n + (i + 1) % n] for i in range(n)]
    + [[i, n + i] for i in range(n)]
)

# ---------- Лаб. 6b: матрицы преобразований ----------
Matrix = list[list[float]]


def identity() -> Matrix:
    return [[1.0 if i == j else 0.0 for j in range(4)] for i in range(4)]


def mul(a: Matrix, b: Matrix) -> Matrix:
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]


def translation(tx: float, ty: float, tz: float) -> Matrix:
    m = identity()
    m[0][3], m[1][3], m[2][3] = tx, ty, tz
    return m


def scaling(sx: float, sy: float, sz: float) -> Matrix:
    m = identity()
    m[0][0], m[1][1], m[2][2] = sx, sy, sz
    return m


def rotation_about_axis(point, axis, angle_deg: float) -> Matrix:
    """Поворот на angle_deg вокруг оси, заданной точкой и направляющим вектором.

    M = T(P) · R(u, θ) · T(-P),  R — формула Родрига.
    """
    ax, ay, az = axis
    length = math.sqrt(ax * ax + ay * ay + az * az)
    if length < 1e-12:
        raise ValueError("Направляющий вектор оси не должен быть нулевым")
    x, y, z = ax / length, ay / length, az / length
    t = math.radians(angle_deg)
    c, s, k = math.cos(t), math.sin(t), 1 - math.cos(t)
    r = [
        [c + x * x * k,     x * y * k - z * s, x * z * k + y * s],
        [y * x * k + z * s, c + y * y * k,     y * z * k - x * s],
        [z * x * k - y * s, z * y * k + x * s, c + z * z * k],
    ]
    m = identity()
    for i in range(3):
        for j in range(3):
            m[i][j] = r[i][j]
    # перенос: P - R·P
    px, py, pz = point
    for i in range(3):
        m[i][3] = (px, py, pz)[i] - (r[i][0] * px + r[i][1] * py + r[i][2] * pz)
    return m


def apply(m: Matrix, vertices) -> list[list[float]]:
    out = []
    for x, y, z in vertices:
        v = (x, y, z, 1.0)
        out.append([sum(m[i][k] * v[k] for k in range(4)) for i in range(3)])
    return out
